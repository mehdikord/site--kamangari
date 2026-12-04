"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { requiredText, slugField } from "@/lib/validation";

// ── Groups ─────────────────────────────────────────────────

const groupSchema = z.object({
  id: idSchema.optional(),
  title: requiredText("عنوان گروه", 150),
  slug: slugField(),
  isActive: z.boolean(),
});

export const saveFaqGroup = adminAction(groupSchema, async ({ id, ...data }) => {
  if (id) {
    const group = await db.faqCategory.update({ where: { id }, data });
    expire(TAGS.content);
    return Number(group.id);
  }
  const last = await db.faqCategory.aggregate({ _max: { sortOrder: true } });
  const group = await db.faqCategory.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  expire(TAGS.content);
  return Number(group.id);
});

export const deleteFaqGroup = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  // questions of the group go with it (FK: CASCADE); the UI says so before confirming
  await db.faqCategory.delete({ where: { id } });
  expire(TAGS.content);
  return null;
});

const orderSchema = z.object({ ids: z.array(idSchema).min(1).max(500) });

export const reorderFaqGroups = adminAction(orderSchema, async ({ ids }) => {
  const count = await db.faqCategory.count({ where: { id: { in: ids } } });
  if (count !== new Set(ids.map(String)).size) throw new ActionError("فهرست گروه‌ها تغییر کرده است؛ صفحه را تازه کنید.");
  await db.$transaction(ids.map((id, i) => db.faqCategory.update({ where: { id }, data: { sortOrder: i } })));
  expire(TAGS.content);
  return null;
});

// ── Questions ──────────────────────────────────────────────

const faqSchema = z.object({
  id: idSchema.optional(),
  faqCategoryId: idSchema,
  question: requiredText("پرسش", 500, 3),
  answer: requiredText("پاسخ", 5000, 2),
  showOnHome: z.boolean(),
  isActive: z.boolean(),
});

export const saveFaq = adminAction(faqSchema, async ({ id, ...data }) => {
  const group = await db.faqCategory.findUnique({ where: { id: data.faqCategoryId }, select: { id: true } });
  if (!group) throw new ActionError("گروه انتخاب‌شده وجود ندارد.", { faqCategoryId: "گروه را دوباره انتخاب کنید." });

  if (id) {
    const current = await db.faq.findUnique({ where: { id }, select: { faqCategoryId: true } });
    if (!current) throw new ActionError("پرسش پیدا نشد یا پیش‌تر حذف شده است.");
    // a question moved to another group goes to the end of that group
    const moved = current.faqCategoryId !== data.faqCategoryId;
    const end = moved ? ((await db.faq.aggregate({ where: { faqCategoryId: data.faqCategoryId }, _max: { sortOrder: true } }))._max.sortOrder ?? -1) + 1 : undefined;
    await db.faq.update({ where: { id }, data: { ...data, ...(moved && { sortOrder: end }) } });
    expire(TAGS.content);
    return Number(id);
  }

  const last = await db.faq.aggregate({ where: { faqCategoryId: data.faqCategoryId }, _max: { sortOrder: true } });
  const faq = await db.faq.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
  expire(TAGS.content);
  return Number(faq.id);
});

export const deleteFaq = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  await db.faq.delete({ where: { id } });
  expire(TAGS.content);
  return null;
});

export const toggleFaq = adminAction(z.object({ id: idSchema, field: z.enum(["isActive", "showOnHome"]), value: z.boolean() }), async ({ id, field, value }) => {
  await db.faq.update({ where: { id }, data: { [field]: value } });
  expire(TAGS.content);
  return null;
});

export const reorderFaqs = adminAction(orderSchema.extend({ groupId: idSchema }), async ({ ids, groupId }) => {
  const count = await db.faq.count({ where: { id: { in: ids }, faqCategoryId: groupId } });
  if (count !== new Set(ids.map(String)).size) throw new ActionError("فهرست پرسش‌ها تغییر کرده است؛ صفحه را تازه کنید.");
  await db.$transaction(ids.map((id, i) => db.faq.update({ where: { id }, data: { sortOrder: i } })));
  expire(TAGS.content);
  return null;
});
