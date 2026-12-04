"use server";

import { z } from "zod";
import { adminAction, ActionError, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { sanitizeRichText, stripTags } from "@/server/sanitize";
import { copyProductAttributes, productAttributesSchema, validateProductAttributes, writeProductAttributes } from "@/server/services/attributes";
import { optionalDate, optionalText, optionalWholeNumber, requiredText, slugField, wholeNumber } from "@/lib/validation";

const optionSchema = z.object({
  id: z.number().int().positive().nullish(),
  label: requiredText("عنوان گزینه", 100),
  price: wholeNumber("قیمت", { min: 0, max: 4_000_000_000 }),
  comparePrice: optionalWholeNumber("قیمت پیش از تخفیف", { min: 0, max: 4_000_000_000 }),
  sku: optionalText("کد گزینه", 100),
});

const schema = z
  .object({
    id: idSchema.optional(),
    name: requiredText("نام محصول", 255, 2),
    slug: slugField(),
    sku: optionalText("کد کالا", 100),
    categoryId: idSchema,
    productTypeId: idSchema.nullish().transform((v) => v ?? null),
    brandId: idSchema.nullish().transform((v) => v ?? null),
    summary: optionalText("خلاصه", 1000),
    description: z.string().max(500_000, "متن توضیحات بیش از حد طولانی است.").default(""),
    optionLabel: optionalText("عنوان گزینه‌ها", 100),
    options: z.array(optionSchema).min(1, "دست‌کم یک گزینه‌ی قیمت لازم است.").max(30, "حداکثر ۳۰ گزینه مجاز است."),
    stock: wholeNumber("موجودی", { max: 1_000_000 }),
    isFlash: z.boolean(),
    flashEndsAt: optionalDate("پایان تخفیف لحظه‌ای"),
    bulkMin: optionalWholeNumber("حداقل تعداد عمده", { min: 2, max: 10_000 }),
    bulkPercent: optionalWholeNumber("درصد تخفیف عمده", { min: 1, max: 90 }),
    features: z.array(z.string().trim().min(1).max(120)).max(12, "حداکثر ۱۲ ویژگی.").default([]),
    attributes: productAttributesSchema,
    imageIds: z.array(z.number().int().positive()).max(20, "حداکثر ۲۰ تصویر.").default([]),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    publishedAt: optionalDate("زمان انتشار"),
    metaTitle: optionalText("عنوان سئو", 255),
    metaDescription: optionalText("توضیح سئو", 500),
  })
  .superRefine((value, ctx) => {
    value.options.forEach((option, i) => {
      if (option.comparePrice !== null && option.comparePrice <= option.price) {
        ctx.addIssue({ code: "custom", path: ["options", i, "comparePrice"], message: "قیمت پیش از تخفیف باید از قیمت فروش بیشتر باشد." });
      }
    });
    if ((value.bulkMin === null) !== (value.bulkPercent === null)) {
      ctx.addIssue({ code: "custom", path: [value.bulkMin === null ? "bulkMin" : "bulkPercent"], message: "حداقل تعداد و درصد تخفیف عمده را با هم وارد کنید." });
    }
  });

export const saveProduct = adminAction(schema, async (input) => {
  const { id, options, attributes, imageIds, features, description, ...fields } = input;

  const category = await db.category.findUnique({ where: { id: fields.categoryId }, select: { id: true } });
  if (!category) throw new ActionError("دسته‌بندی انتخاب‌شده وجود ندارد.", { categoryId: "دسته‌بندی را انتخاب کنید." });
  if (fields.productTypeId) {
    const type = await db.productType.findFirst({ where: { id: fields.productTypeId, categoryId: fields.categoryId } });
    if (!type) throw new ActionError("نوع محصول با دسته‌بندی هم‌خوانی ندارد.", { productTypeId: "نوع را دوباره انتخاب کنید." });
  }
  // only the attributes of the chosen category are kept; throws field errors as attributes.<id>
  const attributeValues = await validateProductAttributes(fields.categoryId, attributes);
  const media = imageIds.length ? await db.media.findMany({ where: { id: { in: imageIds.map(BigInt) }, type: "IMAGE" }, select: { id: true } }) : [];
  if (media.length !== new Set(imageIds).size) throw new ActionError("برخی تصاویر انتخاب‌شده دیگر در رسانه وجود ندارند.", { imageIds: "تصاویر را دوباره انتخاب کنید." });

  const data = {
    ...fields,
    summary: fields.summary ? stripTags(fields.summary) : null,
    description: description ? sanitizeRichText(description) : null,
    features: features.map(stripTags),
    // first publish gets a timestamp so "newest" ordering works
    publishedAt: fields.status === "PUBLISHED" ? (fields.publishedAt ?? new Date()) : fields.publishedAt,
    flashEndsAt: fields.isFlash ? fields.flashEndsAt : null,
  };

  const productId = await db.$transaction(async (tx) => {
    const product = id ? await tx.product.update({ where: { id }, data }) : await tx.product.create({ data });

    // options are diffed, not replaced: carts and order rows keep pointing at the same option ids
    const existing = await tx.productOption.findMany({ where: { productId: product.id }, select: { id: true } });
    const keep = new Set(options.filter((o) => o.id).map((o) => BigInt(o.id!)));
    const stale = existing.filter((o) => !keep.has(o.id)).map((o) => o.id);
    if (stale.length) await tx.productOption.deleteMany({ where: { id: { in: stale } } });
    for (const [sortOrder, option] of options.entries()) {
      const row = { label: option.label, price: option.price, comparePrice: option.comparePrice, sku: option.sku, sortOrder };
      if (option.id && existing.some((e) => e.id === BigInt(option.id!))) await tx.productOption.update({ where: { id: BigInt(option.id) }, data: row });
      else await tx.productOption.create({ data: { ...row, productId: product.id } });
    }

    await writeProductAttributes(tx, product.id, attributeValues);

    await tx.productImage.deleteMany({ where: { productId: product.id } });
    if (imageIds.length) await tx.productImage.createMany({ data: [...new Set(imageIds)].map((mediaId, sortOrder) => ({ productId: product.id, mediaId: BigInt(mediaId), sortOrder })) });

    return product.id;
  }, { timeout: 20_000 });

  expire(TAGS.catalog);
  return Number(productId);
});

export const deleteProducts = adminAction(z.object({ ids: z.array(idSchema).min(1).max(200) }), async ({ ids }) => {
  // order lines keep their snapshot (product_id becomes NULL); reviews and images go with the product
  const result = await db.product.deleteMany({ where: { id: { in: ids } } });
  expire(TAGS.catalog, TAGS.reviews);
  return result.count;
});

export const setProductsStatus = adminAction(z.object({ ids: z.array(idSchema).min(1).max(200), status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]) }), async ({ ids, status }) => {
  const result = await db.product.updateMany({ where: { id: { in: ids } }, data: { status } });
  if (status === "PUBLISHED") await db.product.updateMany({ where: { id: { in: ids }, publishedAt: null }, data: { publishedAt: new Date() } });
  expire(TAGS.catalog);
  return result.count;
});

export const duplicateProduct = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  const source = await db.product.findUniqueOrThrow({ where: { id }, include: { options: true, images: true } });
  let slug = `${source.slug}-copy`;
  for (let n = 2; await db.product.findUnique({ where: { slug }, select: { id: true } }); n += 1) slug = `${source.slug}-copy-${n}`;
  const copy = await db.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        categoryId: source.categoryId,
        productTypeId: source.productTypeId,
        brandId: source.brandId,
        name: `${source.name} (کپی)`,
        slug,
        summary: source.summary,
        description: source.description,
        optionLabel: source.optionLabel,
        stock: source.stock,
        isFlash: false,
        bulkMin: source.bulkMin,
        bulkPercent: source.bulkPercent,
        features: source.features ?? undefined,
        status: "DRAFT",
        metaTitle: source.metaTitle,
        metaDescription: source.metaDescription,
        options: { create: source.options.map((o) => ({ label: o.label, price: o.price, comparePrice: o.comparePrice, sortOrder: o.sortOrder })) },
        images: { create: source.images.map((i) => ({ mediaId: i.mediaId, sortOrder: i.sortOrder })) },
      },
    });
    await copyProductAttributes(tx, source.id, created.id);
    return created;
  });
  expire(TAGS.catalog);
  return Number(copy.id);
});

export const updateStock = adminAction(z.object({ id: idSchema, stock: wholeNumber("موجودی", { max: 1_000_000 }) }), async ({ id, stock }) => {
  await db.product.update({ where: { id }, data: { stock } });
  expire(TAGS.catalog);
  return stock;
});
