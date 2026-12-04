"use server";

import { z } from "zod";
import { adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { mediaRef, optionalText, requiredText, slugField, sortOrder } from "@/lib/validation";

const schema = z.object({
  id: idSchema.optional(),
  name: requiredText("نام برند", 100),
  slug: slugField(),
  description: optionalText("توضیحات", 2000),
  logoId: mediaRef,
  isActive: z.boolean(),
  sortOrder,
});

export const saveBrand = adminAction(schema, async ({ id, logoId, ...data }) => {
  const payload = { ...data, logoId: logoId ? BigInt(logoId) : null };
  const brand = id ? await db.brand.update({ where: { id }, data: payload }) : await db.brand.create({ data: payload });
  expire(TAGS.catalog);
  return Number(brand.id);
});

export const deleteBrand = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  // products keep existing and simply lose the brand (FK: SET NULL)
  await db.brand.delete({ where: { id } });
  expire(TAGS.catalog);
  return null;
});

export const toggleBrand = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }) => {
  await db.brand.update({ where: { id }, data: { isActive } });
  expire(TAGS.catalog);
  return null;
});
