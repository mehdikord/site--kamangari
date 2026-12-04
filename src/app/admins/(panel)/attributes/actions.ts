"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { convertAttributeValues, snapshotAttributeValues } from "@/server/services/attributes";
import { ATTRIBUTE_TYPES, RESERVED_FILTER_KEYS } from "@/lib/attributes";
import { optionalText, requiredText, slugField, sortOrder } from "@/lib/validation";

const schema = z
  .object({
    id: idSchema.optional(),
    name: requiredText("عنوان ویژگی", 100),
    slug: slugField(),
    description: optionalText("توضیحات", 500),
    type: z.enum(ATTRIBUTE_TYPES, { error: "نوع مقدار را انتخاب کنید." }),
    unit: optionalText("واحد", 30),
    isMultiple: z.boolean(),
    isRequired: z.boolean(),
    isFilterable: z.boolean(),
    sortOrder,
    options: z.array(z.object({ id: z.number().int().positive().nullish(), value: requiredText("گزینه", 100) })).max(200, "حداکثر ۲۰۰ گزینه مجاز است.").default([]),
    categoryIds: z.array(z.number().int().positive()).max(500).default([]),
  })
  .superRefine((value, ctx) => {
    if (RESERVED_FILTER_KEYS.includes(value.slug)) ctx.addIssue({ code: "custom", path: ["slug"], message: "این نامک در نشانی فروشگاه رزرو شده است؛ نامک دیگری انتخاب کنید." });
    const seen = new Map<string, number>();
    value.options.forEach((option, i) => {
      const key = option.value.trim().toLowerCase();
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["options", i, "value"], message: "این گزینه تکراری است." });
      seen.set(key, i);
    });
  });

export const saveAttribute = adminAction(schema, async (input) => {
  const { id, options, categoryIds, ...fields } = input;
  const data = { ...fields, unit: fields.type === "NUMBER" ? fields.unit : null, isMultiple: fields.type === "SELECT" ? fields.isMultiple : true };

  const duplicate = await db.attribute.findFirst({ where: { name: data.name, ...(id && { NOT: { id } }) }, select: { id: true } });
  if (duplicate) throw new ActionError("ویژگی دیگری با همین عنوان وجود دارد.", { name: "ویژگی دیگری با همین عنوان وجود دارد." });
  const categories = categoryIds.length ? await db.category.count({ where: { id: { in: categoryIds.map(BigInt) } } }) : 0;
  if (categories !== new Set(categoryIds).size) throw new ActionError("برخی دسته‌بندی‌های انتخاب‌شده دیگر وجود ندارند.", { categoryIds: "دسته‌بندی‌ها را دوباره انتخاب کنید." });

  const result = await db.$transaction(
    async (tx) => {
      const before = id ? await tx.attribute.findUnique({ where: { id }, select: { type: true, isMultiple: true } }) : null;
      if (id && !before) throw new ActionError("این ویژگی دیگر وجود ندارد.");
      const typeChanged = !!before && before.type !== data.type;
      // read the values in their old shape before options or the type change
      const snapshot = typeChanged || (before?.isMultiple && !data.isMultiple) ? await snapshotAttributeValues(tx, id!, before!.type) : null;
      // converting existing values into a select list builds the options from them
      if (data.type === "SELECT" && options.length === 0 && !(typeChanged && snapshot?.some((s) => s.texts.length))) {
        throw new ActionError("برای ویژگی انتخابی دست‌کم یک گزینه بسازید.", { options: "دست‌کم یک گزینه بسازید." });
      }

      const attribute = id ? await tx.attribute.update({ where: { id }, data }) : await tx.attribute.create({ data });

      // options are diffed so the choices products already use keep their ids
      if (data.type === "SELECT") {
        const existing = await tx.attributeOption.findMany({ where: { attributeId: attribute.id }, select: { id: true } });
        const keep = new Set(options.filter((o) => o.id).map((o) => BigInt(o.id!)));
        const stale = existing.filter((o) => !keep.has(o.id)).map((o) => o.id);
        if (stale.length) await tx.attributeOption.deleteMany({ where: { id: { in: stale } } });
        // free the values first: a renamed option may take another one's old name
        for (const option of options) if (option.id && keep.has(BigInt(option.id))) await tx.attributeOption.update({ where: { id: BigInt(option.id) }, data: { value: `__${option.id}` } });
        for (const [index, option] of options.entries()) {
          const row = { value: option.value, sortOrder: index + 1 };
          if (option.id && existing.some((e) => e.id === BigInt(option.id!))) await tx.attributeOption.update({ where: { id: BigInt(option.id) }, data: row });
          else await tx.attributeOption.create({ data: { ...row, attributeId: attribute.id } });
        }
      }

      let conversion: { converted: number; dropped: number } | null = null;
      if (snapshot) conversion = await convertAttributeValues(tx, attribute.id, data.type, data.isMultiple, snapshot);
      if (data.type !== "SELECT") await tx.attributeOption.deleteMany({ where: { attributeId: attribute.id } });

      // categories: new links go to the end of the category's list; removed links take the values with them
      const linked = await tx.categoryAttribute.findMany({ where: { attributeId: attribute.id }, select: { categoryId: true } });
      const wanted = new Set(categoryIds.map(BigInt));
      const removed = linked.filter((l) => !wanted.has(l.categoryId)).map((l) => l.categoryId);
      if (removed.length) {
        await tx.categoryAttribute.deleteMany({ where: { attributeId: attribute.id, categoryId: { in: removed } } });
        await tx.productAttribute.deleteMany({ where: { attributeId: attribute.id, product: { categoryId: { in: removed } } } });
      }
      for (const categoryId of wanted) {
        if (linked.some((l) => l.categoryId === categoryId)) continue;
        const last = await tx.categoryAttribute.aggregate({ where: { categoryId }, _max: { sortOrder: true } });
        await tx.categoryAttribute.create({ data: { categoryId, attributeId: attribute.id, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
      }

      return { id: Number(attribute.id), conversion };
    },
    { timeout: 30_000 },
  );

  expire(TAGS.catalog);
  return result;
});

export const deleteAttribute = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  // category links, options and product values go with it (cascade)
  await db.attribute.delete({ where: { id } });
  expire(TAGS.catalog);
  return null;
});

export const updateAttributeFlag = adminAction(z.object({ id: idSchema, flag: z.enum(["isFilterable", "isRequired"]), value: z.boolean() }), async ({ id, flag, value }) => {
  await db.attribute.update({ where: { id }, data: { [flag]: value } });
  expire(TAGS.catalog);
  return null;
});
