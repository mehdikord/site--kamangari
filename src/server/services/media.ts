import "server-only";
import sharp from "sharp";
import type { Media, MediaFolder, MediaType } from "@/generated/prisma/client";
import { mediaUrl, RESERVED_FOLDERS, type MediaFolderItem, type MediaItem } from "@/lib/media";
import { ActionError } from "../errors";
import { db } from "../db";
import { env } from "../env";
import { defaultDisk, deleteObject, moveObject, putObject, type Disk } from "../storage";

interface Sniffed {
  type: MediaType;
  mime: string;
  ext: string;
}

const ascii = (bytes: Buffer, start: number, end: number) => bytes.subarray(start, end).toString("latin1");

/** Identifies a file from its first bytes. The browser-reported type and the extension are ignored. */
export function sniff(bytes: Buffer): Sniffed | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: "IMAGE", mime: "image/jpeg", ext: "jpg" };
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: "IMAGE", mime: "image/png", ext: "png" };
  if (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a") return { type: "IMAGE", mime: "image/gif", ext: "gif" };
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return { type: "IMAGE", mime: "image/webp", ext: "webp" };
  if (ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);
    if (brand === "avif" || brand === "avis") return { type: "IMAGE", mime: "image/avif", ext: "avif" };
    if (brand === "qt  ") return { type: "VIDEO", mime: "video/quicktime", ext: "mov" };
    if (["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash", "MSNV"].includes(brand)) return { type: "VIDEO", mime: "video/mp4", ext: "mp4" };
    return null;
  }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return { type: "VIDEO", mime: "video/webm", ext: "webm" };
  if (ascii(bytes, 0, 5) === "%PDF-") return { type: "DOCUMENT", mime: "application/pdf", ext: "pdf" };
  if (ascii(bytes, 0, 3) === "ID3" || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return { type: "AUDIO", mime: "audio/mpeg", ext: "mp3" };
  return null;
}

function sizeLimit(type: MediaType) {
  const config = env();
  const mb = type === "IMAGE" ? config.UPLOAD_MAX_IMAGE_MB : type === "VIDEO" ? config.UPLOAD_MAX_VIDEO_MB : config.UPLOAD_MAX_FILE_MB;
  return mb * 1024 * 1024;
}

export const maxUploadBytes = () => {
  const config = env();
  return Math.max(config.UPLOAD_MAX_IMAGE_MB, config.UPLOAD_MAX_VIDEO_MB, config.UPLOAD_MAX_FILE_MB) * 1024 * 1024;
};

/** URL-safe file or folder name: lowercase latin letters, digits and dashes. */
export function slugifyName(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const MAX_EDGE = 2560;

/** Auto-rotates, strips EXIF/GPS metadata and caps very large images. GIFs are kept as they are. */
async function processImage(bytes: Buffer, mime: string) {
  if (mime === "image/gif") {
    const meta = await sharp(bytes, { animated: true }).metadata();
    return { bytes, width: meta.width ?? null, height: meta.pageHeight ?? meta.height ?? null };
  }
  let pipeline = sharp(bytes, { failOn: "error" }).rotate();
  const meta = await sharp(bytes).metadata();
  const longest = Math.max(meta.width ?? 0, meta.height ?? 0);
  if (longest > MAX_EDGE) pipeline = pipeline.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
  if (mime === "image/jpeg") pipeline = pipeline.jpeg({ quality: 86, mozjpeg: true });
  else if (mime === "image/png") pipeline = pipeline.png({ compressionLevel: 9 });
  else if (mime === "image/webp") pipeline = pipeline.webp({ quality: 86 });
  else if (mime === "image/avif") pipeline = pipeline.avif({ quality: 60 });
  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return { bytes: data, width: info.width, height: info.height };
}

async function uniquePath(folderPath: string | null, base: string, ext: string, ignoreId?: bigint) {
  const prefix = folderPath ? `${folderPath}/` : "";
  for (let n = 0; n < 500; n += 1) {
    const candidate = `${prefix}${base}${n ? `-${n}` : ""}.${ext}`;
    const taken = await db.media.findUnique({ where: { path: candidate }, select: { id: true } });
    if (!taken || taken.id === ignoreId) return candidate;
  }
  return `${prefix}${base}-${Date.now().toString(36)}.${ext}`;
}

export async function folderOf(folderId: bigint | null) {
  if (!folderId) return null;
  const folder = await db.mediaFolder.findUnique({ where: { id: folderId } });
  if (!folder) throw new ActionError("پوشه‌ی انتخاب‌شده پیدا نشد.");
  return folder;
}

export interface UploadInput {
  bytes: Buffer;
  originalName: string;
  folderId: bigint | null;
  uploadedById: bigint | null;
  alt?: string | null;
  disk?: Disk;
}

export async function storeUpload({ bytes, originalName, folderId, uploadedById, alt, disk = defaultDisk() }: UploadInput) {
  const kind = sniff(bytes);
  if (!kind) throw new ActionError("نوع فایل پشتیبانی نمی‌شود. تصویر (JPG، PNG، WebP، GIF، AVIF)، ویدیو (MP4، WebM، MOV)، MP3 یا PDF بارگذاری کنید.");
  if (bytes.length > sizeLimit(kind.type)) throw new ActionError(`حجم فایل بیش از حد مجاز است (حداکثر ${Math.round(sizeLimit(kind.type) / 1024 / 1024).toLocaleString("fa-IR")} مگابایت).`);

  let body = bytes;
  let width: number | null = null;
  let height: number | null = null;
  if (kind.type === "IMAGE") {
    try {
      ({ bytes: body, width, height } = await processImage(bytes, kind.mime));
    } catch {
      throw new ActionError("فایل تصویر خراب است یا قابل خواندن نیست.");
    }
  }

  const folder = await folderOf(folderId);
  const original = originalName.normalize("NFC").slice(0, 255);
  const base = slugifyName(original.replace(/\.[^.]*$/, "")) || `file-${Date.now().toString(36)}`;
  const path = await uniquePath(folder?.path ?? null, base, kind.ext);

  await putObject(disk, path, body, kind.mime);
  try {
    return await db.media.create({
      data: {
        folderId: folder?.id ?? null,
        uploadedById,
        type: kind.type,
        disk,
        path,
        filename: path.split("/").pop()!,
        originalName: original,
        mimeType: kind.mime,
        extension: kind.ext,
        size: body.length,
        width,
        height,
        alt: alt?.trim() || null,
      },
    });
  } catch (error) {
    // keep storage and database consistent if the insert fails
    await deleteObject(disk, path).catch(() => undefined);
    throw error;
  }
}

/** Renames and/or moves a file. The public URL changes, so links pasted into content must be updated. */
export async function relocateMedia(media: Media, folderId: bigint | null, newBase?: string) {
  const folder = await folderOf(folderId);
  const base = newBase ? slugifyName(newBase) || media.filename.replace(/\.[^.]*$/, "") : media.filename.replace(/\.[^.]*$/, "");
  const sameFolder = (folder?.id ?? null) === media.folderId;
  if (sameFolder && `${base}.${media.extension}` === media.filename) return media;
  const path = await uniquePath(folder?.path ?? null, base, media.extension, media.id);
  await moveObject(media.disk as Disk, media.path, path);
  return db.media.update({ where: { id: media.id }, data: { path, filename: path.split("/").pop()!, folderId: folder?.id ?? null } });
}

/** Where a file is used; deleting is refused while this is not empty. */
export async function mediaUsage(id: bigint) {
  const [products, categories, brands, posts] = await Promise.all([
    db.productImage.findMany({ where: { mediaId: id }, select: { product: { select: { id: true, name: true } } }, take: 20 }),
    db.category.findMany({ where: { imageId: id }, select: { id: true, name: true } }),
    db.brand.findMany({ where: { logoId: id }, select: { id: true, name: true } }),
    db.post.findMany({ where: { coverId: id }, select: { id: true, title: true } }),
  ]);
  return [
    ...products.map((p) => ({ kind: "محصول", id: Number(p.product.id), label: p.product.name, href: `/admins/products/${p.product.id}` })),
    ...categories.map((c) => ({ kind: "دسته‌بندی", id: Number(c.id), label: c.name, href: "/admins/categories" })),
    ...brands.map((b) => ({ kind: "برند", id: Number(b.id), label: b.name, href: "/admins/brands" })),
    ...posts.map((p) => ({ kind: "نوشته", id: Number(p.id), label: p.title, href: `/admins/blog/${p.id}` })),
  ];
}

export async function removeMedia(media: Media) {
  await db.media.delete({ where: { id: media.id } });
  await deleteObject(media.disk as Disk, media.path).catch((error) => console.error("[media] could not delete object", media.path, error));
}

export function validateFolderSlug(slug: string, parentId: bigint | null) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ActionError("نامک پوشه فقط می‌تواند حروف کوچک انگلیسی، عدد و خط تیره داشته باشد.", { slug: "فقط حروف کوچک انگلیسی، عدد و خط تیره." });
  if (!parentId && RESERVED_FOLDERS.includes(slug)) throw new ActionError("این نام برای سیستم رزرو شده است.", { slug: "این نام رزرو شده است." });
}

export const toMediaItem = (media: Media): MediaItem => ({
  id: Number(media.id),
  folderId: media.folderId === null ? null : Number(media.folderId),
  type: media.type,
  path: media.path,
  url: mediaUrl(media.path),
  filename: media.filename,
  originalName: media.originalName,
  mimeType: media.mimeType,
  extension: media.extension,
  size: media.size,
  width: media.width,
  height: media.height,
  alt: media.alt,
  title: media.title,
  createdAt: media.createdAt.toISOString(),
});

export const toFolderItem = (folder: MediaFolder): MediaFolderItem => ({
  id: Number(folder.id),
  parentId: folder.parentId === null ? null : Number(folder.parentId),
  name: folder.name,
  slug: folder.slug,
  path: folder.path,
});
