"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { CATEGORY_ICONS, type CategoryIconKey } from "@/components/brand/category-icon";
import { fa } from "@/lib/format";
import { colorField, mediaRef, optionalText, requiredText, slugField, sortOrder } from "@/lib/validation";

const ICON_KEYS = Object.keys(CATEGORY_ICONS) as [CategoryIconKey, ...CategoryIconKey[]];

const schema = z.object({
  id: idSchema.optional(),
  name: requiredText("نام دسته", 100),
  slug: slugField(),
  description: optionalText("توضیح کوتاه", 255),
  icon: z.enum(ICON_KEYS, { error: "آیکون معتبر نیست." }).nullish().transform((v) => v ?? null),
  tint: colorField("رنگ پس‌زمینه"),
  ink: colorField("رنگ آیکون"),
  isTobacco: z.boolean(),
  isActive: z.boolean(),
  imageId: mediaRef,
  sortOrder,
  metaTitle: optionalText("عنوان سئو", 255),
  metaDescription: optionalText("توضیح متا", 500),
});

export const saveCategory = adminAction(schema, async ({ id, imageId, ...data }) => {
  const payload = { ...data, imageId: imageId ? BigInt(imageId) : null };
  const category = id ? await db.category.update({ where: { id }, data: payload }) : await db.category.create({ data: payload });
  expire(TAGS.catalog);
  return Number(category.id);
});

export const deleteCategory = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  const products = await db.product.count({ where: { categoryId: id } });
  if (products) throw new ActionError(`${fa(products)} محصول در این دسته است. ابتدا محصولات را به دسته‌ی دیگری منتقل یا حذف کنید.`);
  // product types are removed with the category (cascade)
  await db.category.delete({ where: { id } });
  expire(TAGS.catalog);
  return null;
});

export const toggleCategory = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }) => {
  await db.category.update({ where: { id }, data: { isActive } });
  expire(TAGS.catalog);
  return null;
});

/* ---------- product types ---------- */

const typeSchema = z.object({
  id: idSchema.optional(),
  categoryId: idSchema,
  name: requiredText("نام نوع", 100),
});

export const saveProductType = adminAction(typeSchema, async ({ id, categoryId, name }) => {
  const duplicate = await db.productType.findFirst({ where: { categoryId, name, ...(id && { NOT: { id } }) }, select: { id: true } });
  if (duplicate) throw new ActionError("این نوع در همین دسته وجود دارد.", { name: "این نوع در همین دسته وجود دارد." });
  if (id) {
    const type = await db.productType.update({ where: { id, categoryId }, data: { name } });
    expire(TAGS.catalog);
    return Number(type.id);
  }
  const last = await db.productType.aggregate({ where: { categoryId }, _max: { sortOrder: true } });
  const type = await db.productType.create({ data: { categoryId, name, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  expire(TAGS.catalog);
  return Number(type.id);
});

export const deleteProductType = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  // products keep existing and lose their type (FK: SET NULL)
  await db.productType.delete({ where: { id } });
  expire(TAGS.catalog);
  return null;
});

export const reorderProductTypes = adminAction(z.object({ categoryId: idSchema, ids: z.array(idSchema).max(200) }), async ({ categoryId, ids }) => {
  const owned = await db.productType.count({ where: { categoryId, id: { in: ids } } });
  if (owned !== ids.length) throw new ActionError("فهرست انواع معتبر نیست. صفحه را بازخوانی کنید.");
  await db.$transaction(ids.map((id, index) => db.productType.update({ where: { id }, data: { sortOrder: index + 1 } })));
  expire(TAGS.catalog);
  return null;
});

/* ---------- attributes ---------- */

/** Sets which attributes the category's products have, in this order. Detached attributes take their product values with them. */
export const setCategoryAttributes = adminAction(z.object({ categoryId: idSchema, ids: z.array(idSchema).max(200) }), async ({ categoryId, ids }) => {
  const unique = [...new Set(ids)];
  const found = unique.length ? await db.attribute.count({ where: { id: { in: unique } } }) : 0;
  if (found !== unique.length) throw new ActionError("برخی ویژگی‌ها دیگر وجود ندارند. صفحه را بازخوانی کنید.");
  await db.$transaction(async (tx) => {
    const current = await tx.categoryAttribute.findMany({ where: { categoryId }, select: { attributeId: true } });
    const removed = current.map((c) => c.attributeId).filter((id) => !unique.includes(id));
    if (removed.length) {
      await tx.categoryAttribute.deleteMany({ where: { categoryId, attributeId: { in: removed } } });
      await tx.productAttribute.deleteMany({ where: { attributeId: { in: removed }, product: { categoryId } } });
    }
    for (const [index, attributeId] of unique.entries()) {
      await tx.categoryAttribute.upsert({
        where: { categoryId_attributeId: { categoryId, attributeId } },
        create: { categoryId, attributeId, sortOrder: index + 1 },
        update: { sortOrder: index + 1 },
      });
    }
  });
  expire(TAGS.catalog);
  return null;
});
