import "server-only";
import { z } from "zod";
import { describeError, fieldErrorsOf, type ActionResult } from "./action";
import { hit, waitMessage } from "./rate-limit";
import { clientIp } from "./request";

interface Limit {
  /** Requests allowed per window and per client IP. */
  max: number;
  windowSeconds: number;
}

/**
 * Wraps a Server Action that visitors can call: rate-limits by IP, validates the input and
 * returns a serialisable result. (Next.js already rejects cross-origin Server Action calls.)
 */
export function publicAction<S extends z.ZodType, R>(name: string, limit: Limit, schema: S, handler: (input: z.output<S>, ctx: { ip: string }) => Promise<R>) {
  return async (raw: z.input<S>): Promise<ActionResult<R>> => {
    const ip = await clientIp();
    const allowed = await hit(`${name}:ip:${ip}`, limit.max, limit.windowSeconds);
    if (!allowed.ok) return { ok: false, error: waitMessage(allowed.retryAfter) };
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "لطفاً خطاهای فرم را برطرف کنید.", fieldErrors: fieldErrorsOf(parsed.error) };
    try {
      return { ok: true, data: await handler(parsed.data, { ip }) };
    } catch (error) {
      return { ok: false, ...describeError(error) };
    }
  };
}
