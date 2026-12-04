import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { ProfileView, type SessionRow } from "./profile-view";

export const metadata: Metadata = { title: "حساب من" };

export default async function ProfilePage() {
  const me = await requireAdmin();
  const [admin, sessions] = await Promise.all([
    db.admin.findUniqueOrThrow({ where: { id: me.id }, select: { name: true, phone: true, lastLoginAt: true, lastLoginIp: true, createdAt: true } }),
    db.adminSession.findMany({ where: { adminId: me.id, expiresAt: { gt: new Date() } }, orderBy: { lastActivityAt: "desc" } }),
  ]);

  const rows: SessionRow[] = sessions.map((s) => ({
    id: Number(s.id),
    ip: s.ipAddress ?? "",
    userAgent: s.userAgent ?? "",
    lastActivityAt: s.lastActivityAt.getTime(),
    createdAt: s.createdAt.getTime(),
    current: s.id === me.sessionId,
  }));

  return <ProfileView name={admin.name} phone={admin.phone} createdAt={admin.createdAt.getTime()} sessions={rows} />;
}
