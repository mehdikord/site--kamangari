import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/server/db";
import { storeUpload } from "@/server/services/media";

const FOLDERS: { path: string; name: string }[] = [
  { path: "products", name: "محصولات" },
  { path: "products/images", name: "تصاویر محصولات" },
  { path: "products/videos", name: "ویدیوهای محصولات" },
  { path: "categories", name: "دسته‌بندی‌ها" },
  { path: "brands", name: "برندها" },
  { path: "blog", name: "وبلاگ" },
  { path: "pages", name: "صفحات" },
  { path: "general", name: "عمومی" },
];

export async function seedMediaFolders() {
  for (const folder of FOLDERS) {
    const segments = folder.path.split("/");
    const parentPath = segments.slice(0, -1).join("/");
    const parent = parentPath ? await db.mediaFolder.findUnique({ where: { path: parentPath } }) : null;
    await db.mediaFolder.upsert({
      where: { path: folder.path },
      create: { path: folder.path, name: folder.name, slug: segments.at(-1)!, parentId: parent?.id ?? null },
      update: {},
    });
  }
  console.log(`  • ${FOLDERS.length} media folders`);
}

/**
 * Uploads a file from public/ into a media folder once; later runs return the existing row.
 * Keyed by original name + folder, so re-seeding never duplicates files.
 */
export async function importPublicFile(publicPath: string, folderPath: string, alt?: string) {
  const folder = await db.mediaFolder.findUniqueOrThrow({ where: { path: folderPath } });
  const originalName = path.basename(publicPath);
  const existing = await db.media.findFirst({ where: { folderId: folder.id, originalName } });
  if (existing) return existing;
  const bytes = await readFile(path.join(process.cwd(), "public", publicPath));
  return storeUpload({ bytes, originalName, folderId: folder.id, uploadedById: null, alt });
}
