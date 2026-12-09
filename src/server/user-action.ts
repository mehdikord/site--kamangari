import "server-only";
import { z } from "zod";
import { describeError, fieldErrorsOf, type ActionResult } from "./action";
import { currentUser, type SessionUser } from "./auth/user-session";
import { hit, waitMessage } from "./rate-limit";

/**
 * Wraps a customer Server Action: requires a live customer session, limits how fast one account can
 * call it, validates the input and returns a serialisable result instead of throwing.
 */
export function userAction<S extends z.ZodType, R>(schema: S, handler: (input: z.output<S>, user: SessionUser) => Promise<R>) {
  return async (raw: z.input<S>): Promise<ActionResult<R>> => {
    const user = await currentUser();
    if (!user) return { ok: false, error: "نشست شما به پایان رسیده است. لطفاً دوباره وارد شوید.", fieldErrors: { _: "signed-out" } };
    const allowed = await hit(`user:${user.id}`, 120, 60);
    if (!allowed.ok) return { ok: false, error: waitMessage(allowed.retryAfter) };
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "لطفاً خطاهای فرم را برطرف کنید.", fieldErrors: fieldErrorsOf(parsed.error) };
    try {
      return { ok: true, data: await handler(parsed.data, user) };
    } catch (error) {
      return { ok: false, ...describeError(error) };
    }
  };
}
