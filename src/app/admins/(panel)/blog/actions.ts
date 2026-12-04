"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { isBlankHtml, sanitizeRichText } from "@/server/sanitize";
import { mediaRef, optionalDate, optionalText, requiredText, slugField } from "@/lib/validation";

const STATUSES = ["DRAFT", "PUBLISHED"] as const;

const schema = z.object({
  id: idSchema.optional(),
  title: requiredText("عنوان نوشته", 255, 2),
  slug: slugField(),
  excerpt: optionalText("خلاصه", 1000),
  content: z.string().max(1_000_000, "متن نوشته بیش از حد طولانی است.").default(""),
  coverId: mediaRef,
  postCategoryId: idSchema.nullish().transform((v) => v ?? null),
  status: z.enum(STATUSES),
  publishedAt: optionalDate("زمان انتشار"),
  metaTitle: optionalText("عنوان سئو", 255),
  metaDescription: optionalText("توضیح سئو", 500),
});

export const savePost = adminAction(schema, async ({ id, coverId, content, ...fields }, admin) => {
  const html = sanitizeRichText(content);
  if (fields.status === "PUBLISHED" && isBlankHtml(html)) throw new ActionError("نوشته‌ی بدون متن را نمی‌توان منتشر کرد.", { content: "متن نوشته را بنویسید." });

  if (fields.postCategoryId && !(await db.postCategory.findUnique({ where: { id: fields.postCategoryId }, select: { id: true } }))) {
    throw new ActionError("دسته‌ی انتخاب‌شده وجود ندارد.", { postCategoryId: "دسته را دوباره انتخاب کنید." });
  }
  if (coverId && !(await db.media.findFirst({ where: { id: BigInt(coverId), type: "IMAGE" }, select: { id: true } }))) {
    throw new ActionError("تصویر کاور دیگر در رسانه وجود ندارد.", { coverId: "تصویر را دوباره انتخاب کنید." });
  }

  const data = {
    ...fields,
    content: html,
    coverId: coverId ? BigInt(coverId) : null,
    publishedAt: fields.status === "PUBLISHED" ? (fields.publishedAt ?? new Date()) : fields.publishedAt,
  };

  const post = id ? await db.post.update({ where: { id }, data }) : await db.post.create({ data: { ...data, authorId: admin.id } });
  expire(TAGS.blog);
  return Number(post.id);
});

const idsSchema = z.object({ ids: z.array(idSchema).min(1).max(200) });

export const deletePosts = adminAction(idsSchema, async ({ ids }) => {
  const result = await db.post.deleteMany({ where: { id: { in: ids } } });
  expire(TAGS.blog);
  return result.count;
});

export const setPostsStatus = adminAction(idsSchema.extend({ status: z.enum(STATUSES) }), async ({ ids, status }) => {
  if (status === "PUBLISHED") {
    const empty = await db.post.findMany({ where: { id: { in: ids } }, select: { content: true } });
    if (empty.some((p) => isBlankHtml(p.content))) throw new ActionError("برخی نوشته‌ها متن ندارند و منتشر نشدند.");
  }
  const result = await db.post.updateMany({ where: { id: { in: ids } }, data: { status } });
  if (status === "PUBLISHED") await db.post.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: new Date() } });
  expire(TAGS.blog);
  return result.count;
});
