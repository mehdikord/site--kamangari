"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { isBlankHtml, sanitizeRichText } from "@/server/sanitize";
import { optionalText, requiredText, slugField } from "@/lib/validation";
import { isSystemPage } from "./system";

const schema = z.object({
  id: idSchema.optional(),
  title: requiredText("عنوان صفحه", 255, 2),
  slug: slugField(),
  content: z.string().max(1_000_000, "متن صفحه بیش از حد طولانی است.").default(""),
  isActive: z.boolean(),
  metaTitle: optionalText("عنوان سئو", 255),
  metaDescription: optionalText("توضیح سئو", 500),
});

export const savePage = adminAction(schema, async ({ id, content, ...fields }) => {
  const html = sanitizeRichText(content);
  if (fields.isActive && isBlankHtml(html)) throw new ActionError("صفحه‌ی فعال نمی‌تواند خالی باشد.", { content: "متن صفحه را بنویسید." });

  if (id) {
    const current = await db.page.findUnique({ where: { id }, select: { slug: true } });
    if (!current) throw new ActionError("صفحه پیدا نشد یا پیش‌تر حذف شده است.");
    if (isSystemPage(current.slug) && current.slug !== fields.slug) {
      throw new ActionError("نامک این صفحه در فروشگاه استفاده می‌شود و قابل تغییر نیست.", { slug: "نامک صفحه‌های سیستمی ثابت است." });
    }
  }

  const data = { ...fields, content: html };
  const page = id ? await db.page.update({ where: { id }, data }) : await db.page.create({ data });
  expire(TAGS.content);
  return Number(page.id);
});

export const deletePage = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  await db.page.delete({ where: { id } });
  expire(TAGS.content);
  return null;
});

export const togglePage = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }) => {
  if (isActive) {
    const page = await db.page.findUnique({ where: { id }, select: { content: true } });
    if (page && isBlankHtml(page.content)) throw new ActionError("صفحه‌ی خالی را نمی‌توان فعال کرد.");
  }
  await db.page.update({ where: { id }, data: { isActive } });
  expire(TAGS.content);
  return null;
});
