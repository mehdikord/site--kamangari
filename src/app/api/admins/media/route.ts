import type { NextRequest } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { currentAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { ActionError } from "@/server/errors";
import { param, oneOf, pageCount } from "@/server/list";
import { hit } from "@/server/rate-limit";
import { isSameOrigin } from "@/server/request";
import { maxUploadBytes, storeUpload, toFolderItem, toMediaItem } from "@/server/services/media";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const TYPES = ["IMAGE", "VIDEO", "AUDIO", "DOCUMENT"] as const;
const PER_PAGE = 40;

/** GET /api/admins/media?folder=&q=&type=&page= — one page of files plus the whole folder tree. */
export async function GET(request: NextRequest) {
  if (!(await currentAdmin())) return json({ error: "unauthorized" }, 401);

  const params = Object.fromEntries(request.nextUrl.searchParams);
  const folderParam = param(params, "folder");
  const q = param(params, "q").trim().slice(0, 100);
  const type = oneOf(param(params, "type"), TYPES);
  const page = Math.max(1, Number(param(params, "page")) || 1);

  const where: Prisma.MediaWhereInput = {};
  // searching looks through every folder; browsing shows one folder ("root" = files outside any folder)
  if (q) where.OR = [{ originalName: { contains: q } }, { filename: { contains: q } }, { alt: { contains: q } }, { title: { contains: q } }];
  else if (folderParam === "root") where.folderId = null;
  else if (/^\d+$/.test(folderParam)) where.folderId = BigInt(folderParam);
  if (type) where.type = type;

  const [total, items, folders] = await Promise.all([
    db.media.count({ where }),
    db.media.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    db.mediaFolder.findMany({ orderBy: [{ path: "asc" }], include: { _count: { select: { media: true } } } }),
  ]);

  return json({
    items: items.map(toMediaItem),
    total,
    page,
    pages: pageCount(total, PER_PAGE),
    folders: folders.map((f) => ({ ...toFolderItem(f), count: f._count.media })),
  });
}

/** POST /api/admins/media (multipart: file, folderId?) — uploads one file. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json({ error: "درخواست نامعتبر است." }, 403);
  const admin = await currentAdmin();
  if (!admin) return json({ error: "نشست شما به پایان رسیده است. لطفاً دوباره وارد شوید." }, 401);

  const limit = await hit(`media-upload:${admin.id}`, 300, 60 * 60);
  if (!limit.ok) return json({ error: "تعداد بارگذاری‌ها بیش از حد مجاز است. کمی بعد تلاش کنید." }, 429);

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > maxUploadBytes() + 1024 * 1024) return json({ error: "حجم فایل بیش از حد مجاز است." }, 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "فایل دریافت نشد." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return json({ error: "فایلی انتخاب نشده است." }, 400);
  if (file.size > maxUploadBytes()) return json({ error: "حجم فایل بیش از حد مجاز است." }, 413);

  const folderRaw = String(form.get("folderId") ?? "");
  const folderId = /^\d+$/.test(folderRaw) ? BigInt(folderRaw) : null;

  try {
    const media = await storeUpload({ bytes: Buffer.from(await file.arrayBuffer()), originalName: file.name || "file", folderId, uploadedById: admin.id });
    return json({ item: toMediaItem(media) }, 201);
  } catch (error) {
    if (error instanceof ActionError) return json({ error: error.message }, 422);
    console.error("[media upload]", error);
    return json({ error: "بارگذاری انجام نشد. اتصال فضای ذخیره‌سازی را بررسی کنید." }, 500);
  }
}
