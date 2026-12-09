// Zod building blocks with Persian messages. Used by admin forms on the client and by Server Actions.
import { z } from "zod";
import { digitsOnly, latinDigits, normalizeMobile } from "./format";

const n = (value: number) => value.toLocaleString("fa-IR");

/** Required single-line text. */
export const requiredText = (label: string, max = 255, min = 1) =>
  z
    .string({ error: `${label} را وارد کنید.` })
    .trim()
    .min(min, min > 1 ? `${label} باید دست‌کم ${n(min)} نویسه باشد.` : `${label} را وارد کنید.`)
    .max(max, `${label} حداکثر ${n(max)} نویسه است.`);

/** Optional text: empty input becomes null. */
export const optionalText = (label: string, max = 255) =>
  z
    .string()
    .trim()
    .max(max, `${label} حداکثر ${n(max)} نویسه است.`)
    .nullish()
    .transform((value) => value || null);

/** Unicode-friendly URL slug: letters, digits and single dashes. */
export const slugField = (label = "نامک") =>
  z
    .string({ error: `${label} را وارد کنید.` })
    .trim()
    .toLowerCase()
    .min(1, `${label} را وارد کنید.`)
    .max(120, `${label} حداکثر ${n(120)} نویسه است.`)
    .regex(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u, `${label} فقط می‌تواند حرف، عدد و خط تیره (بدون فاصله) داشته باشد.`);

/** Turns a title into a slug suggestion. */
export function toSlug(value: string) {
  return latinDigits(value)
    .trim()
    .toLowerCase()
    .replace(/[‌\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

/** Non-negative whole number; accepts Persian digits and thousands separators. */
export const wholeNumber = (label: string, { min = 0, max = 4_000_000_000 } = {}) =>
  z.preprocess(
    (value) => (typeof value === "string" ? (digitsOnly(value) === "" ? undefined : Number(digitsOnly(value))) : value),
    z
      .number({ error: `${label} را وارد کنید.` })
      .int(`${label} باید عدد صحیح باشد.`)
      .min(min, `${label} نمی‌تواند کمتر از ${n(min)} باشد.`)
      .max(max, `${label} نمی‌تواند بیشتر از ${n(max)} باشد.`),
  );

export const optionalWholeNumber = (label: string, opts?: { min?: number; max?: number }) =>
  z.preprocess((value) => (value === "" || value === null || value === undefined || (typeof value === "string" && digitsOnly(value) === "") ? null : value), wholeNumber(label, opts).nullable());

export const mobileField = (label = "شماره‌ی موبایل") =>
  z
    .string({ error: `${label} را وارد کنید.` })
    .transform((value, ctx) => {
      const mobile = normalizeMobile(value);
      if (!mobile) {
        ctx.addIssue({ code: "custom", message: `${label} باید ۱۱ رقم باشد و با ۰۹ شروع شود.` });
        return z.NEVER;
      }
      return mobile;
    });

export const passwordField = (label = "رمز عبور") =>
  z
    .string({ error: `${label} را وارد کنید.` })
    .min(8, `${label} باید دست‌کم ۸ نویسه باشد.`)
    .max(128, `${label} حداکثر ۱۲۸ نویسه است.`)
    .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), `${label} باید هم حرف انگلیسی و هم عدد داشته باشد.`);

export const colorField = (label: string) => z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, `${label} باید کد رنگ شش‌رقمی مثل #bd3a0b باشد.`);

/** Optional reference to a media row. */
export const mediaRef = z.number().int().positive().nullish().transform((value) => value ?? null);

export const sortOrder = z.coerce.number().int().min(-100000).max(100000).default(0);

/** Optional date: an ISO timestamp from the Jalali date picker, stored as a UTC timestamp. */
export const optionalDate = (label: string) =>
  z
    .string()
    .nullish()
    .transform((value, ctx) => {
      if (!value) return null;
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        ctx.addIssue({ code: "custom", message: `${label} معتبر نیست.` });
        return z.NEVER;
      }
      return date;
    });

/** Iranian national code (کد ملی) with its check digit. */
export function isNationalCode(value: string) {
  if (!/^\d{10}$/.test(value) || /^(\d)\1{9}$/.test(value)) return false;
  const sum = [...value.slice(0, 9)].reduce((total, digit, i) => total + Number(digit) * (10 - i), 0) % 11;
  const check = Number(value[9]);
  return sum < 2 ? check === sum : check === 11 - sum;
}

/** Ten-digit Iranian postal code; accepts Persian digits and separators. */
export const postalCodeField = () =>
  z
    .string({ error: "کد پستی را وارد کنید." })
    .transform(digitsOnly)
    .refine((value) => value.length === 10, "کد پستی باید ۱۰ رقم باشد.");
