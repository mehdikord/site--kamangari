import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import { isProduction } from "../env";
import { clientIp, userAgent } from "../request";
import { USER_COOKIE, USER_LOGIN_PATH } from "./cookie";

/** A customer stays signed in for this long without a visit… */
const IDLE_TTL_MS = 1000 * 60 * 60 * 24 * 30;
/** …and the expiry is pushed forward at most this often. */
const TOUCH_EVERY_MS = 1000 * 60 * 30;

export interface SessionUser {
  id: bigint;
  mobile: string;
  firstName: string | null;
  lastName: string | null;
  sessionId: bigint;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createUserSession(userId: bigint) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + IDLE_TTL_MS);
  await db.userSession.create({
    data: { userId, tokenHash: hashToken(token), expiresAt, ipAddress: await clientIp(), userAgent: await userAgent() },
  });
  (await cookies()).set(USER_COOKIE, token, { httpOnly: true, secure: isProduction, sameSite: "lax", path: "/", expires: expiresAt });
}

/** The signed-in customer for this request, or null. Cached per request. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(USER_COOKIE)?.value;
  if (!token || token.length > 100) return null;

  const session = await db.userSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, mobile: true, firstName: true, lastName: true, isActive: true } } },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.isActive) return null;

  if (Date.now() - session.lastActivityAt.getTime() > TOUCH_EVERY_MS) {
    await db.userSession.update({ where: { id: session.id }, data: { lastActivityAt: new Date(), expiresAt: new Date(Date.now() + IDLE_TTL_MS) } });
  }
  const { user } = session;
  return { id: user.id, mobile: user.mobile, firstName: user.firstName, lastName: user.lastName, sessionId: session.id };
});

/** For pages and layouts under /users: a visitor without a session goes to the login page. */
export async function requireUser(next = "/users") {
  const user = await currentUser();
  if (!user) redirect(`${USER_LOGIN_PATH}?next=${encodeURIComponent(next)}`);
  return user;
}

export async function destroyUserSession() {
  const store = await cookies();
  const token = store.get(USER_COOKIE)?.value;
  if (token) await db.userSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(USER_COOKIE);
}
