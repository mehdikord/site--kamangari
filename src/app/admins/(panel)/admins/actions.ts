"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { hashPassword } from "@/server/auth/password";
import { revokeSessions } from "@/server/auth/session";
import { db } from "@/server/db";
import { mobileField, passwordField, requiredText } from "@/lib/validation";

const schema = z.object({
  id: idSchema.optional(),
  name: requiredText("نام", 100, 2),
  phone: mobileField(),
  password: z.union([z.literal(""), passwordField()]).optional(),
  isActive: z.boolean(),
});

export const saveAdmin = adminAction(schema, async ({ id, name, phone, password, isActive }, me) => {
  if (!id) {
    if (!password) throw new ActionError("رمز عبور را وارد کنید.", { password: "برای مدیر جدید رمز عبور لازم است." });
    const created = await db.admin.create({ data: { name, phone, isActive, password: await hashPassword(password) } });
    return Number(created.id);
  }

  const self = id === me.id;
  if (self && !isActive) throw new ActionError("نمی‌توانید حساب خودتان را غیرفعال کنید.");
  // your own password goes through the profile page, which asks for the current one
  if (self && password) throw new ActionError("رمز عبور خودتان را از صفحه‌ی «حساب من» تغییر دهید.", { password: "از صفحه‌ی حساب من تغییر دهید." });

  await db.admin.update({ where: { id }, data: { name, phone, isActive, ...(password ? { password: await hashPassword(password) } : {}) } });
  // a new password or a disabled account signs the person out everywhere
  if (password || !isActive) await revokeSessions(id);
  return Number(id);
});

export const toggleAdmin = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }, me) => {
  if (id === me.id && !isActive) throw new ActionError("نمی‌توانید حساب خودتان را غیرفعال کنید.");
  await db.admin.update({ where: { id }, data: { isActive } });
  if (!isActive) await revokeSessions(id);
  return null;
});

export const deleteAdmin = adminAction(z.object({ id: idSchema }), async ({ id }, me) => {
  if (id === me.id) throw new ActionError("نمی‌توانید حساب خودتان را حذف کنید.");
  await db.$transaction(async (tx) => {
    const others = await tx.admin.count({ where: { id: { not: id }, isActive: true } });
    if (others === 0) throw new ActionError("دست‌کم یک مدیر فعال باید باقی بماند.");
    // posts and history keep their rows; the author / actor link is cleared by the foreign keys
    await tx.admin.delete({ where: { id } });
  });
  return null;
});
