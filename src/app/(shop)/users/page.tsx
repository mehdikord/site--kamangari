import type { Metadata } from "next";
import { DashboardView } from "@/components/users/dashboard-view";
import { requireUser } from "@/server/auth/user-session";
import { getOverview } from "@/server/queries/account";

export const metadata: Metadata = { title: "پیشخوان" };

export default async function UsersDashboardPage() {
  const user = await requireUser();
  return <DashboardView {...await getOverview(user.id)} />;
}
