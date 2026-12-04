// Product attributes: shared by the admin panel, the Server Actions and the storefront.
import { latinDigits } from "./format";

export const ATTRIBUTE_TYPES = ["TEXT", "NUMBER", "SELECT", "CHECKBOX"] as const;
export type AttributeType = (typeof ATTRIBUTE_TYPES)[number];

export const ATTRIBUTE_TYPE_META: Record<AttributeType, { label: string; hint: string }> = {
  TEXT: { label: "متن", hint: "مقدار نوشتنی، مثل «شش ماه ضمانت»" },
  NUMBER: { label: "عدد", hint: "مقدار عددی با واحد اختیاری، مثل «۷۲ سانتی‌متر»" },
  SELECT: { label: "انتخابی", hint: "یک یا چند گزینه از فهرستی که خودتان می‌سازید" },
  CHECKBOX: { label: "بله / خیر", hint: "دارد یا ندارد، مثل «قابل شارژ»" },
};

/** Attribute definition as the product form and the storefront see it. */
export interface AttributeDef {
  id: number;
  name: string;
  slug: string;
  description: string;
  type: AttributeType;
  unit: string;
  isMultiple: boolean;
  isRequired: boolean;
  isFilterable: boolean;
  options: { id: number; value: string }[];
}

/** A product's value for one attribute, in form shape: text for TEXT and NUMBER, option ids for SELECT. */
export type AttributeValue = { text: string } | { optionIds: number[] } | { bool: boolean };

/** Shop query keys an attribute slug may not take, so filters never collide with them. */
export const RESERVED_FILTER_KEYS = ["q", "cat", "type", "brand", "min", "max", "sale", "flash", "stock", "rating", "sort", "page", "per", "view"];

export const YES_WORDS = ["بله", "دارد", "آری", "هست", "yes", "true", "1"];
export const NO_WORDS = ["خیر", "ندارد", "نه", "نیست", "no", "false", "0"];

/** Parses "۷۲", "1,250", "۲٫۵" or "2/5" into a number; null if it is not one. */
export function parseNumber(value: string): number | null {
  const text = latinDigits(value).trim().replace(/[,،٬\s]/g, "").replace(/[٫/]/g, ".");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

/** The first number inside a text such as "۷۲ سانتی‌متر" or "حدود 1,250 گرم"; used when converting text values. */
export function extractNumber(value: string): number | null {
  const text = latinDigits(value).replace(/(\d)[٬,،](?=\d{3}(?!\d))/g, "$1").replace(/(\d)[٫/.](?=\d)/g, "$1.");
  const match = text.match(/-?\d+(?:\.\d+)?/);
  return match ? parseNumber(match[0]) : null;
}

const decimal = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 3 });

/** Display text of a number value, e.g. "۷۲ سانتی‌متر". */
export const formatNumberValue = (value: number, unit?: string | null) => `${decimal.format(value)}${unit ? ` ${unit}` : ""}`;

export const formatBooleanValue = (value: boolean) => (value ? "بله" : "خیر");
