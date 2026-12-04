"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { optionalText, requiredText, sortOrder } from "@/lib/validation";

const schema = z.object({
  id: idSchema.optional(),
  authorName: requiredText("نام مشتری", 100, 2),
  city: optionalText("شهر", 100),
  rating: z.coerce.number().int().min(1, "امتیاز را انتخاب کنید.").max(5, "امتیاز حداکثر ۵ است."),
  body: requiredText("متن نظر", 2000, 5),
  isActive: z.boolean(),
  sortOrder,
});

export const saveTestimonial = adminAction(schema, async ({ id, ...data }) => {
  const row = id ? await db.testimonial.update({ where: { id }, data }) : await db.testimonial.create({ data });
  expire(TAGS.content);
  return Number(row.id);
});

export const deleteTestimonial = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  await db.testimonial.delete({ where: { id } });
  expire(TAGS.content);
  return null;
});

export const toggleTestimonial = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }) => {
  await db.testimonial.update({ where: { id }, data: { isActive } });
  expire(TAGS.content);
  return null;
});
