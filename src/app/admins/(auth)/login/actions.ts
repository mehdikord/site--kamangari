"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ADMIN_HOME_PATH } from "@/server/auth/cookie";
import { verifyPassword } from "@/server/auth/password";
import { createSession, destroySession } from "@/server/auth/session";
import { db } from "@/server/db";
import { clear, hit, waitMessage } from "@/server/rate-limit";
import { clientIp } from "@/server/request";
import { normalizeMobile } from "@/lib/format";

export interface LoginState {
  error?: string;
  phone?: string;
}

const schema = z.object({
  phone: z.string().max(30),
  password: z.string().min(1).max(128),
  next: z.string().max(500).optional(),
});

/** Only same-site panel paths are accepted as a post-login destination (no open redirect). */
function safeNext(value: string | undefined) {
  if (!value || !value.startsWith("/admins") || value.startsWith("//") || value.includes("\\")) return ADMIN_HOME_PATH;
  return value;
}

const GENERIC = "شماره‌ی موبایل یا رمز عبور نادرست است.";

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({ phone: form.get("phone"), password: form.get("password"), next: form.get("next") ?? undefined });
  const typedPhone = String(form.get("phone") ?? "").slice(0, 30);
  if (!parsed.success) return { error: "شماره‌ی موبایل و رمز عبور را وارد کنید.", phone: typedPhone };

  const phone = normalizeMobile(parsed.data.phone);
  if (!phone) return { error: "شماره‌ی موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.", phone: typedPhone };

  // two throttles: one per address, one per account
  const ip = await clientIp();
  const byIp = await hit(`admin-login:ip:${ip}`, 20, 15 * 60);
  const byPhone = await hit(`admin-login:phone:${phone}`, 6, 15 * 60);
  if (!byIp.ok || !byPhone.ok) return { error: waitMessage(Math.max(byIp.retryAfter, byPhone.retryAfter)), phone: typedPhone };

  const admin = await db.admin.findUnique({ where: { phone } });
  const valid = await verifyPassword(parsed.data.password, admin?.password);
  if (!admin || !valid || !admin.isActive) return { error: GENERIC, phone: typedPhone };

  await clear(`admin-login:phone:${phone}`);
  await createSession(admin.id);
  await db.admin.update({ where: { id: admin.id }, data: { lastLoginAt: new Date(), lastLoginIp: ip } });
  redirect(safeNext(parsed.data.next));
}

export async function logout() {
  await destroySession();
  redirect("/admins/login");
}
