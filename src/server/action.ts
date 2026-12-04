import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { currentAdmin, type AdminUser } from "./auth/session";
import { ActionError, type FieldErrors } from "./errors";

export { ActionError, type FieldErrors };

z.config(z.locales.fa());

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export function fieldErrorsOf(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}

const UNIQUE_FIELDS: Record<string, string> = {
  slug: "این نامک (slug) قبلاً استفاده شده است.",
  phone: "این شماره قبلاً ثبت شده است.",
  code: "این کد قبلاً ثبت شده است.",
  name: "این نام قبلاً ثبت شده است.",
  sku: "این کد کالا (SKU) قبلاً ثبت شده است.",
  path: "فایل یا پوشه‌ای با همین نام وجود دارد.",
};

/** Turns known database errors into messages an editor can act on. */
export function describeError(error: unknown): { error: string; fieldErrors?: FieldErrors } {
  if (error instanceof ActionError) return { error: error.message, fieldErrors: error.fieldErrors };
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = JSON.stringify(error.meta ?? {});
      const field = Object.keys(UNIQUE_FIELDS).find((key) => target.includes(key));
      const message = field ? UNIQUE_FIELDS[field] : "این مقدار تکراری است.";
      return { error: message, fieldErrors: field ? { [field]: message } : undefined };
    }
    if (error.code === "P2003" || error.code === "P2014") return { error: "این مورد به داده‌های دیگری وابسته است و قابل حذف یا تغییر نیست." };
    if (error.code === "P2025") return { error: "مورد موردنظر پیدا نشد یا پیش‌تر حذف شده است." };
  }
  console.error("[action]", error);
  return { error: "خطای غیرمنتظره‌ای رخ داد. لطفاً دوباره تلاش کنید." };
}

/**
 * Wraps an admin Server Action: requires a live admin session, validates the input with the
 * schema and returns a serialisable result instead of throwing.
 */
export function adminAction<S extends z.ZodType, R>(schema: S, handler: (input: z.output<S>, admin: AdminUser) => Promise<R>) {
  return async (raw: z.input<S>): Promise<ActionResult<R>> => {
    const admin = await currentAdmin();
    if (!admin) return { ok: false, error: "نشست شما به پایان رسیده است. لطفاً دوباره وارد شوید." };
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "لطفاً خطاهای فرم را برطرف کنید.", fieldErrors: fieldErrorsOf(parsed.error) };
    try {
      return { ok: true, data: await handler(parsed.data, admin) };
    } catch (error) {
      return { ok: false, ...describeError(error) };
    }
  };
}

/** Parses an id coming from the client into the BigInt Prisma expects. */
export const idSchema = z.coerce
  .number()
  .int()
  .positive()
  .transform((value) => BigInt(value));

export const toId = (value: number | string | bigint) => BigInt(value);
