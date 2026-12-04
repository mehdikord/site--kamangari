"use server";

import { z } from "zod";
import { adminAction, ActionError, idSchema } from "@/server/action";
import { db } from "@/server/db";
import { mediaUsage, relocateMedia, removeMedia, toFolderItem, toMediaItem, validateFolderSlug } from "@/server/services/media";
import { optionalText, requiredText } from "@/lib/validation";

const folderSchema = z.object({
  id: idSchema.optional(),
  parentId: idSchema.nullish().transform((v) => v ?? null),
  name: requiredText("نام پوشه", 100),
  slug: z.string().trim().toLowerCase().min(1, "نامک پوشه را وارد کنید.").max(100),
});

export const saveFolder = adminAction(folderSchema, async ({ id, parentId, name, slug }) => {
  if (id) {
    const folder = await db.mediaFolder.findUniqueOrThrow({ where: { id } });
    if (slug !== folder.slug) {
      validateFolderSlug(slug, folder.parentId);
      // the slug is part of every file URL inside; only empty folders may change it
      const files = await db.media.count({ where: { path: { startsWith: `${folder.path}/` } } });
      const children = await db.mediaFolder.count({ where: { parentId: folder.id } });
      if (files || children) throw new ActionError("نامک پوشه‌ای که فایل یا زیرپوشه دارد قابل تغییر نیست، چون نشانی فایل‌ها عوض می‌شود.", { slug: "پوشه خالی نیست." });
      const parentPath = folder.path.split("/").slice(0, -1).join("/");
      const updated = await db.mediaFolder.update({ where: { id }, data: { name, slug, path: parentPath ? `${parentPath}/${slug}` : slug } });
      return toFolderItem(updated);
    }
    return toFolderItem(await db.mediaFolder.update({ where: { id }, data: { name } }));
  }

  validateFolderSlug(slug, parentId);
  const parent = parentId ? await db.mediaFolder.findUnique({ where: { id: parentId } }) : null;
  if (parentId && !parent) throw new ActionError("پوشه‌ی والد پیدا نشد.");
  if (parent && parent.path.split("/").length >= 5) throw new ActionError("حداکثر پنج سطح پوشه مجاز است.");
  const folder = await db.mediaFolder.create({ data: { name, slug, parentId, path: parent ? `${parent.path}/${slug}` : slug } });
  return toFolderItem(folder);
});

export const deleteFolder = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  const [files, children] = await Promise.all([db.media.count({ where: { folderId: id } }), db.mediaFolder.count({ where: { parentId: id } })]);
  if (files || children) throw new ActionError("فقط پوشه‌ی خالی قابل حذف است. ابتدا فایل‌ها و زیرپوشه‌ها را جابه‌جا یا حذف کنید.");
  await db.mediaFolder.delete({ where: { id } });
  return null;
});

const mediaSchema = z.object({
  id: idSchema,
  alt: optionalText("متن جایگزین", 255),
  title: optionalText("عنوان", 255),
  filename: z.string().trim().max(80).optional(),
  folderId: idSchema.nullish().transform((v) => v ?? null),
});

export const updateMedia = adminAction(mediaSchema, async ({ id, alt, title, filename, folderId }) => {
  let media = await db.media.findUniqueOrThrow({ where: { id } });
  media = await relocateMedia(media, folderId, filename || undefined);
  return toMediaItem(await db.media.update({ where: { id }, data: { alt, title } }));
});

export const moveMedia = adminAction(z.object({ ids: z.array(idSchema).min(1).max(100), folderId: idSchema.nullish().transform((v) => v ?? null) }), async ({ ids, folderId }) => {
  const items = await db.media.findMany({ where: { id: { in: ids } } });
  for (const media of items) await relocateMedia(media, folderId);
  return items.length;
});

export const getMediaUsage = adminAction(z.object({ id: idSchema }), async ({ id }) => mediaUsage(id));

export const deleteMedia = adminAction(z.object({ ids: z.array(idSchema).min(1).max(100) }), async ({ ids }) => {
  const items = await db.media.findMany({ where: { id: { in: ids } } });
  const blocked: string[] = [];
  let removed = 0;
  for (const media of items) {
    if ((await mediaUsage(media.id)).length) {
      blocked.push(media.originalName);
      continue;
    }
    await removeMedia(media);
    removed += 1;
  }
  if (blocked.length && !removed) throw new ActionError(`این فایل در بخش‌های دیگر استفاده شده و قابل حذف نیست: ${blocked.slice(0, 3).join("، ")}`);
  return { removed, blocked };
});
