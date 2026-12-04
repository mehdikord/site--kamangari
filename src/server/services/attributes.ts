import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { extractNumber, NO_WORDS, parseNumber, YES_WORDS, type AttributeDef, type AttributeType } from "@/lib/attributes";
import { ActionError, type FieldErrors } from "../errors";
import { db } from "../db";
import { stripTags } from "../sanitize";

type Tx = Prisma.TransactionClient;

/** Upper bound for number values: DECIMAL(15, 3) holds 12 integer digits. */
const NUMBER_LIMIT = 999_999_999_999;

/** All attributes with their options, in panel order. */
export async function loadAttributeDefs(where: Prisma.AttributeWhereInput = {}): Promise<AttributeDef[]> {
  const rows = await db.attribute.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, value: true } } },
  });
  return rows.map((a) => ({
    id: Number(a.id),
    name: a.name,
    slug: a.slug,
    description: a.description ?? "",
    type: a.type,
    unit: a.unit ?? "",
    isMultiple: a.isMultiple,
    isRequired: a.isRequired,
    isFilterable: a.isFilterable,
    options: a.options.map((o) => ({ id: Number(o.id), value: o.value })),
  }));
}

/* ─── product values ─────────────────────────────────────────────── */

export const productAttributesSchema = z
  .array(
    z.object({
      attributeId: z.number().int().positive(),
      text: z.string().max(1000).optional(),
      optionIds: z.array(z.number().int().positive()).max(200).optional(),
      bool: z.boolean().nullish(),
    }),
  )
  .max(200)
  .default([]);

export type ProductAttributesInput = z.output<typeof productAttributesSchema>;

/** A validated value, ready to write. */
interface CleanValue {
  attributeId: bigint;
  valueText: string | null;
  valueNumber: number | null;
  valueBoolean: boolean | null;
  optionIds: bigint[];
}

/**
 * Checks the submitted values against the attributes attached to the category and returns the rows to
 * store. Values of attributes the category does not have are dropped. Field errors use `attributes.<id>`.
 */
export async function validateProductAttributes(categoryId: bigint, input: ProductAttributesInput): Promise<CleanValue[]> {
  const attached = await db.categoryAttribute.findMany({
    where: { categoryId },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { attribute: { include: { options: { select: { id: true } } } } },
  });
  const byId = new Map(input.map((v) => [BigInt(v.attributeId), v]));
  const errors: FieldErrors = {};
  const clean: CleanValue[] = [];

  for (const { attribute } of attached) {
    const raw = byId.get(attribute.id);
    const key = `attributes.${attribute.id}`;
    const row: CleanValue = { attributeId: attribute.id, valueText: null, valueNumber: null, valueBoolean: null, optionIds: [] };
    let filled = false;

    switch (attribute.type) {
      case "TEXT": {
        const text = stripTags(raw?.text ?? "").trim();
        if (text.length > 255) errors[key] = `«${attribute.name}» حداکثر ۲۵۵ نویسه است.`;
        else if (text) [row.valueText, filled] = [text, true];
        break;
      }
      case "NUMBER": {
        const text = (raw?.text ?? "").trim();
        if (!text) break;
        const number = parseNumber(text);
        if (number === null) errors[key] = `برای «${attribute.name}» یک عدد معتبر وارد کنید.`;
        else if (Math.abs(number) > NUMBER_LIMIT) errors[key] = `«${attribute.name}» بیش از حد بزرگ است.`;
        else [row.valueNumber, filled] = [Math.round(number * 1000) / 1000, true];
        break;
      }
      case "SELECT": {
        const allowed = new Set(attribute.options.map((o) => o.id));
        const ids = [...new Set(raw?.optionIds ?? [])].map(BigInt).filter((id) => allowed.has(id));
        if (!attribute.isMultiple && ids.length > 1) errors[key] = `برای «${attribute.name}» فقط یک گزینه انتخاب کنید.`;
        else if (ids.length) [row.optionIds, filled] = [ids, true];
        break;
      }
      case "CHECKBOX": {
        if (typeof raw?.bool === "boolean") [row.valueBoolean, filled] = [raw.bool, true];
        break;
      }
    }

    if (errors[key]) continue;
    if (!filled) {
      if (attribute.isRequired) errors[key] = attribute.type === "SELECT" || attribute.type === "CHECKBOX" ? `«${attribute.name}» را انتخاب کنید.` : `«${attribute.name}» را وارد کنید.`;
      continue;
    }
    clean.push(row);
  }

  if (Object.keys(errors).length) throw new ActionError("ویژگی‌های محصول را بررسی کنید.", errors);
  return clean;
}

/** Replaces all attribute values of a product. */
export async function writeProductAttributes(tx: Tx, productId: bigint, values: CleanValue[]) {
  await tx.productAttribute.deleteMany({ where: { productId } });
  for (const { optionIds, ...value } of values) {
    await tx.productAttribute.create({
      data: { ...value, productId, options: optionIds.length ? { create: optionIds.map((attributeOptionId) => ({ attributeOptionId })) } : undefined },
    });
  }
}

/** Copies a product's values onto another product (used by "duplicate"). */
export async function copyProductAttributes(tx: Tx, fromId: bigint, toId: bigint) {
  const rows = await tx.productAttribute.findMany({ where: { productId: fromId }, include: { options: { select: { attributeOptionId: true } } } });
  for (const row of rows) {
    await tx.productAttribute.create({
      data: {
        productId: toId,
        attributeId: row.attributeId,
        valueText: row.valueText,
        valueNumber: row.valueNumber,
        valueBoolean: row.valueBoolean,
        options: row.options.length ? { create: row.options.map((o) => ({ attributeOptionId: o.attributeOptionId })) } : undefined,
      },
    });
  }
}

/* ─── type changes ───────────────────────────────────────────────── */

const normalizeWord = (value: string) => value.trim().toLowerCase();
const YES = new Set(YES_WORDS.map(normalizeWord));
const NO = new Set(NO_WORDS.map(normalizeWord));

/** Every product's current value of an attribute, as plain texts. Read this before changing the attribute. */
export async function snapshotAttributeValues(tx: Tx, attributeId: bigint, type: AttributeType) {
  const rows = await tx.productAttribute.findMany({
    where: { attributeId },
    include: { options: { include: { option: { select: { value: true, sortOrder: true, id: true } } } } },
  });
  return rows.map((row) => {
    let texts: string[] = [];
    if (type === "TEXT" && row.valueText) texts = [row.valueText];
    if (type === "NUMBER" && row.valueNumber !== null) texts = [String(Number(row.valueNumber))];
    if (type === "CHECKBOX" && row.valueBoolean !== null) texts = [row.valueBoolean ? "بله" : "خیر"];
    if (type === "SELECT") texts = row.options.map((o) => o.option).sort((a, b) => a.sortOrder - b.sortOrder || Number(a.id - b.id)).map((o) => o.value);
    return { productId: row.productId, texts };
  });
}

/**
 * Rewrites the values of an attribute in its new type from a snapshot taken before the change.
 * Values that cannot be converted (e.g. "بزرگ" into a number) are removed. Missing options are created.
 */
export async function convertAttributeValues(tx: Tx, attributeId: bigint, type: AttributeType, isMultiple: boolean, snapshot: { productId: bigint; texts: string[] }[]) {
  await tx.productAttribute.deleteMany({ where: { attributeId } });

  let optionIds = new Map<string, bigint>();
  let nextSort = 0;
  if (type === "SELECT") {
    const options = await tx.attributeOption.findMany({ where: { attributeId }, select: { id: true, value: true, sortOrder: true } });
    optionIds = new Map(options.map((o) => [normalizeWord(o.value), o.id]));
    nextSort = Math.max(0, ...options.map((o) => o.sortOrder)) + 1;
  }

  let converted = 0;
  for (const { productId, texts } of snapshot) {
    const data: Prisma.ProductAttributeUncheckedCreateInput = { productId, attributeId };
    if (type === "TEXT") {
      const text = texts.join("، ").slice(0, 255);
      if (!text) continue;
      data.valueText = text;
    } else if (type === "NUMBER") {
      const number = texts.map(extractNumber).find((n): n is number => n !== null && Math.abs(n) <= NUMBER_LIMIT);
      if (number === undefined) continue;
      data.valueNumber = Math.round(number * 1000) / 1000;
    } else if (type === "CHECKBOX") {
      const word = texts.map(normalizeWord).find((t) => YES.has(t) || NO.has(t));
      if (word === undefined) continue;
      data.valueBoolean = YES.has(word);
    } else {
      const ids: bigint[] = [];
      for (const text of texts.map((t) => t.trim().slice(0, 100)).filter(Boolean)) {
        let id = optionIds.get(normalizeWord(text));
        if (id === undefined) {
          id = (await tx.attributeOption.create({ data: { attributeId, value: text, sortOrder: nextSort++ } })).id;
          optionIds.set(normalizeWord(text), id);
        }
        if (!ids.includes(id)) ids.push(id);
      }
      const chosen = isMultiple ? ids : ids.slice(0, 1);
      if (!chosen.length) continue;
      data.options = { create: chosen.map((attributeOptionId) => ({ attributeOptionId })) };
    }
    await tx.productAttribute.create({ data });
    converted += 1;
  }
  return { converted, dropped: snapshot.length - converted };
}
