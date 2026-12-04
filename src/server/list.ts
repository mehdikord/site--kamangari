import "server-only";
import { digitsOnly } from "@/lib/format";

type Params = Record<string, string | string[] | undefined>;

export function param(params: Params, key: string) {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.slice(0, 200) ?? "";
}

/** Paging and search parameters for admin lists, clamped to sane values. */
export function listParams(params: Params, per = 20) {
  const page = Math.max(1, Math.min(10_000, Number(digitsOnly(param(params, "page"))) || 1));
  const q = param(params, "q").trim().slice(0, 100);
  return { page, per, q, skip: (page - 1) * per, take: per };
}

export function pageCount(total: number, per: number) {
  return Math.max(1, Math.ceil(total / per));
}

/** Allows only known values, e.g. for status filters. */
export function oneOf<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}
