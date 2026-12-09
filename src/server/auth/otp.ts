import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "../db";
import { ActionError } from "../errors";
import { hit, waitMessage } from "../rate-limit";
import { otpCodeFor, sendOtpSms, smsIsFake } from "../sms";

export const OTP_LENGTH = 6;
/** A code is valid for this long… */
export const OTP_TTL_SECONDS = 120;
/** …a new one can be requested after this long… */
export const OTP_RESEND_SECONDS = 90;
/** …and it is burned after this many wrong guesses. */
const MAX_ATTEMPTS = 5;

const hashCode = (mobile: string, code: string) => createHash("sha256").update(`${mobile}:${code}`).digest("hex");

/** Sends a login code to the mobile (or pretends to, in fake SMS mode). */
export async function issueOtp(mobile: string, ip: string) {
  const latest = await db.otpCode.findFirst({ where: { mobile, consumedAt: null }, orderBy: { id: "desc" } });
  if (latest) {
    const wait = Math.ceil((latest.createdAt.getTime() + OTP_RESEND_SECONDS * 1000 - Date.now()) / 1000);
    // the code already sent is still on its way: tell the browser to keep waiting rather than fail
    if (wait > 0 && latest.expiresAt.getTime() > Date.now()) {
      return { expiresIn: Math.ceil((latest.expiresAt.getTime() - Date.now()) / 1000), resendIn: wait, testCode: smsIsFake() ? otpCodeFor(() => "") : null };
    }
  }

  const perMobile = await hit(`otp:mobile:${mobile}`, 6, 3600);
  if (!perMobile.ok) throw new ActionError(waitMessage(perMobile.retryAfter));

  const code = otpCodeFor(() => String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0"));
  await db.otpCode.updateMany({ where: { mobile, consumedAt: null }, data: { consumedAt: new Date() } });
  const row = await db.otpCode.create({
    data: { mobile, codeHash: hashCode(mobile, code), expiresAt: new Date(Date.now() + OTP_TTL_SECONDS * 1000), ipAddress: ip },
  });
  try {
    await sendOtpSms(mobile, code);
  } catch (error) {
    await db.otpCode.delete({ where: { id: row.id } });
    throw error;
  }
  // opportunistic clean-up keeps the table small
  if (Math.random() < 0.05) await db.otpCode.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86_400_000) } } });

  return { expiresIn: OTP_TTL_SECONDS, resendIn: OTP_RESEND_SECONDS, testCode: smsIsFake() ? code : null };
}

/** Checks a code and consumes it. Throws a message for the buyer when it does not match. */
export async function consumeOtp(mobile: string, code: string) {
  const row = await db.otpCode.findFirst({ where: { mobile, consumedAt: null }, orderBy: { id: "desc" } });
  if (!row || row.expiresAt.getTime() <= Date.now()) throw new ActionError("کد تأیید منقضی شده است. لطفاً کد جدید دریافت کنید.", { code: "expired" });
  if (row.attempts >= MAX_ATTEMPTS) throw new ActionError("تعداد تلاش‌های نادرست زیاد بود. لطفاً کد جدید دریافت کنید.", { code: "expired" });

  const expected = Buffer.from(row.codeHash);
  const given = Buffer.from(hashCode(mobile, code));
  if (!timingSafeEqual(expected, given)) {
    await db.otpCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    const left = MAX_ATTEMPTS - row.attempts - 1;
    throw new ActionError(left > 0 ? `کد واردشده صحیح نیست. ${left.toLocaleString("fa-IR")} بار دیگر می‌توانید تلاش کنید.` : "کد واردشده صحیح نیست. لطفاً کد جدید دریافت کنید.", { code: left > 0 ? "wrong" : "expired" });
  }

  // a second tab submitting the same code at once must not get a second session
  const taken = await db.otpCode.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: new Date() } });
  if (!taken.count) throw new ActionError("این کد پیش‌تر استفاده شده است. لطفاً کد جدید دریافت کنید.", { code: "expired" });
}
