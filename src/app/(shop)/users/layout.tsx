import type { Metadata } from "next";
import { PanelShell } from "@/components/users/panel-shell";
import { fullName } from "@/lib/account";
import { requireUser } from "@/server/auth/user-session";
import { getNavCounts } from "@/server/queries/account";
import { db } from "@/server/db";

export const metadata: Metadata = {
  title: { default: "حساب کاربری", template: "%s | حساب کاربری" },
  robots: { index: false, follow: false },
};

const monthYear = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "long", timeZone: "Asia/Tehran" });

/** The customer panel. Every page below it runs only with a live customer session. */
export default async function UsersLayout({ children }: LayoutProps<"/users">) {
  const user = await requireUser();
  const [counts, row] = await Promise.all([getNavCounts(user.id), db.user.findUniqueOrThrow({ where: { id: user.id }, select: { createdAt: true } })]);
  return (
    <PanelShell user={{ name: fullName(user), mobile: user.mobile, since: monthYear.format(row.createdAt) }} counts={counts}>
      {children}
    </PanelShell>
  );
}
