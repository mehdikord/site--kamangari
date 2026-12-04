import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import { isProduction } from "../env";
import { clientIp, userAgent } from "../request";
import { ADMIN_COOKIE, ADMIN_LOGIN_PATH } from "./cookie";

/** A session expires after this long without activity… */
const IDLE_TTL_MS = 1000 * 60 * 60 * 24 * 3;
/** …and is pushed forward at most this often, to avoid a write on every request. */
const TOUCH_EVERY_MS = 1000 * 60 * 10;

export interface AdminUser {
  id: bigint;
  name: string;
  phone: string;
  sessionId: bigint;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function writeCookie(token: string, expires: Date) {
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function createSession(adminId: bigint) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + IDLE_TTL_MS);
  await db.adminSession.create({
    data: { adminId, tokenHash: hashToken(token), expiresAt, ipAddress: await clientIp(), userAgent: await userAgent() },
  });
  await writeCookie(token, expiresAt);
}

/**
 * The signed-in admin for this request, or null. Cached per request, so layouts,
 * pages and actions can all call it freely.
 */
export const currentAdmin = cache(async (): Promise<AdminUser | null> => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || token.length > 100) return null;

  const session = await db.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { admin: { select: { id: true, name: true, phone: true, isActive: true } } },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.admin.isActive) return null;

  if (Date.now() - session.lastActivityAt.getTime() > TOUCH_EVERY_MS) {
    await db.adminSession.update({
      where: { id: session.id },
      data: { lastActivityAt: new Date(), expiresAt: new Date(Date.now() + IDLE_TTL_MS) },
    });
  }
  return { id: session.admin.id, name: session.admin.name, phone: session.admin.phone, sessionId: session.id };
});

/** For pages and layouts: sends a visitor without a session to the login page. */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect(ADMIN_LOGIN_PATH);
  return admin;
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(ADMIN_COOKIE);
}

/** Signs an admin out everywhere except, optionally, the current session. */
export async function revokeSessions(adminId: bigint, keepSessionId?: bigint) {
  await db.adminSession.deleteMany({ where: { adminId, ...(keepSessionId ? { id: { not: keepSessionId } } : {}) } });
}

export async function pruneSessions() {
  await db.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
