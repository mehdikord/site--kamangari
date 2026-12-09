import type { Metadata } from "next";
import { SecurityView } from "@/components/users/security-view";
import { requireUser } from "@/server/auth/user-session";
import { getDeviceSessions } from "@/server/queries/account";

export const metadata: Metadata = { title: "دستگاه‌ها و امنیت" };

export default async function UserSecurityPage() {
  const user = await requireUser("/users/security");
  return <SecurityView devices={await getDeviceSessions(user.id, user.sessionId)} />;
}
