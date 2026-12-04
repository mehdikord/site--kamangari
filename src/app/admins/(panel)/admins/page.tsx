import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { AdminsView, type AdminRow } from "./admins-view";

export const metadata: Metadata = { title: "مدیران" };

export default async function AdminsPage() {
  const me = await requireAdmin();
  const now = new Date();
  const admins = await db.admin.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      name: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      lastLoginIp: true,
      createdAt: true,
      _count: { select: { sessions: { where: { expiresAt: { gt: now } } } } },
    },
  });

  const rows: AdminRow[] = admins.map((a) => ({
    id: Number(a.id),
    name: a.name,
    phone: a.phone,
    isActive: a.isActive,
    lastLoginAt: a.lastLoginAt?.getTime() ?? null,
    lastLoginIp: a.lastLoginIp ?? "",
    sessions: a._count.sessions,
    createdAt: a.createdAt.getTime(),
    self: a.id === me.id,
  }));

  return <AdminsView rows={rows} />;
}
