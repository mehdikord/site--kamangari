import "server-only";
import { env, isProduction } from "./env";
import { ActionError } from "./errors";

/*
 * SMS delivery. Only login codes are sent for now.
 *
 * SMS_DRIVER=fake (the default) sends nothing: every login code is OTP_TEST_CODE (123456), so sign-in
 * can be used before the Kavenegar account is connected. SMS_DRIVER=kavenegar sends real messages.
 */

/** True while codes are fixed and no SMS goes out. The login page shows the test code in this mode. */
export const smsIsFake = () => env().SMS_DRIVER === "fake";

/** The code to send: fixed in fake mode, random otherwise. */
export function otpCodeFor(random: () => string) {
  return smsIsFake() ? env().OTP_TEST_CODE : random();
}

/**
 * Kavenegar "verify lookup": sends the code through a template approved in the Kavenegar panel.
 * TODO(kavenegar): check against the account's documentation once the API key and template are provided.
 */
async function sendWithKavenegar(mobile: string, code: string) {
  const { KAVENEGAR_API_KEY: key, KAVENEGAR_OTP_TEMPLATE: template } = env();
  if (!key || !template) throw new Error("KAVENEGAR_API_KEY and KAVENEGAR_OTP_TEMPLATE must be set when SMS_DRIVER=kavenegar");
  const url = new URL(`https://api.kavenegar.com/v1/${encodeURIComponent(key)}/verify/lookup.json`);
  url.search = new URLSearchParams({ receptor: mobile, token: code, template }).toString();
  const response = await fetch(url, { method: "POST", signal: AbortSignal.timeout(10_000) });
  const body = (await response.json().catch(() => null)) as { return?: { status?: number; message?: string } } | null;
  if (!response.ok || body?.return?.status !== 200) {
    throw new Error(`Kavenegar error ${body?.return?.status ?? response.status}: ${body?.return?.message ?? response.statusText}`);
  }
}

export async function sendOtpSms(mobile: string, code: string) {
  if (smsIsFake()) {
    if (isProduction) console.warn(`[sms] SMS_DRIVER=fake: no SMS sent to ${mobile.slice(0, 4)}***; the login code is the fixed test code.`);
    return;
  }
  try {
    await sendWithKavenegar(mobile, code);
  } catch (error) {
    console.error("[sms]", error);
    throw new ActionError("ارسال پیامک با خطا روبه‌رو شد. لطفاً چند لحظه‌ی دیگر دوباره تلاش کنید.");
  }
}
