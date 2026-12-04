"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { PROVINCES } from "@/lib/provinces";
import { requiredText, sortOrder, wholeNumber } from "@/lib/validation";

const schema = z.object({
  id: idSchema.optional(),
  code: z
    .string({ error: "شناسه را وارد کنید." })
    .trim()
    .toLowerCase()
    .min(2, "شناسه باید دست‌کم ۲ نویسه باشد.")
    .max(50, "شناسه حداکثر ۵۰ نویسه است.")
    .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, "شناسه فقط حروف کوچک انگلیسی، عدد و خط تیره است."),
  name: requiredText("نام روش", 100),
  eta: requiredText("زمان تحویل", 150),
  cost: wholeNumber("هزینه‌ی ارسال", { max: 100_000_000 }),
  freeEligible: z.boolean(),
  province: z
    .string()
    .nullish()
    .transform((v) => v || null)
    .refine((v) => v === null || (PROVINCES as readonly string[]).includes(v), "استان معتبر نیست."),
  isActive: z.boolean(),
  sortOrder,
});

export const saveShippingMethod = adminAction(schema, async ({ id, ...data }) => {
  const method = id ? await db.shippingMethod.update({ where: { id }, data }) : await db.shippingMethod.create({ data });
  expire(TAGS.commerce);
  return Number(method.id);
});

export const deleteShippingMethod = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  // past orders keep a snapshot of the method's name and cost (FK: SET NULL)
  await db.shippingMethod.delete({ where: { id } });
  expire(TAGS.commerce);
  return null;
});

export const toggleShippingMethod = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }) => {
  await db.shippingMethod.update({ where: { id }, data: { isActive } });
  expire(TAGS.commerce);
  return null;
});
