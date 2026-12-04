"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { revokeSessions } from "@/server/auth/session";
import { db } from "@/server/db";
import { hit, waitMessage } from "@/server/rate-limit";
import { passwordField, requiredText } from "@/lib/validation";

export const updateProfile = adminAction(z.object({ name: requiredText("نام", 100, 2) }), async ({ name }, me) => {
  await db.admin.update({ where: { id: me.id }, data: { name } });
  return null;
});

const passwordSchema = z
  .object({
    current: z.string().min(1, "رمز عبور فعلی را وارد کنید.").max(128),
    password: passwordField("رمز عبور جدید"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "تکرار رمز عبور با رمز جدید یکسان نیست." })
  .refine((v) => v.password !== v.current, { path: ["password"], message: "رمز جدید باید با رمز فعلی فرق داشته باشد." });

export const changePassword = adminAction(passwordSchema, async ({ current, password }, me) => {
  const limit = await hit(`admin-password:${me.id}`, 5, 15 * 60);
  if (!limit.ok) throw new ActionError(waitMessage(limit.retryAfter));

  const admin = await db.admin.findUnique({ where: { id: me.id }, select: { password: true } });
  if (!(await verifyPassword(current, admin?.password))) throw new ActionError("رمز عبور فعلی درست نیست.", { current: "رمز عبور فعلی درست نیست." });

  await db.admin.update({ where: { id: me.id }, data: { password: await hashPassword(password) } });
  // everyone else holding this account is signed out; this browser stays in
  await revokeSessions(me.id, me.sessionId);
  return null;
});

export const revokeSession = adminAction(z.object({ id: idSchema }), async ({ id }, me) => {
  if (id === me.sessionId) throw new ActionError("برای بستن نشست فعلی از گزینه‌ی خروج استفاده کنید.");
  // scoped to the signed-in admin, so one admin can never end another's session by id
  const { count } = await db.adminSession.deleteMany({ where: { id, adminId: me.id } });
  if (!count) throw new ActionError("این نشست پیش‌تر بسته شده است.");
  return null;
});

export const revokeOtherSessions = adminAction(z.object({}), async (_input, me) => {
  await revokeSessions(me.id, me.sessionId);
  return null;
});
