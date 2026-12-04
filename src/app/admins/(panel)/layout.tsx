import { Sidebar } from "@/components/admin/shell/sidebar";
import { Topbar } from "@/components/admin/shell/topbar";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { getSettings } from "@/server/queries/settings";

async function badgeCounts() {
  const [orders, reviews, inquiries] = await Promise.all([
    db.order.count({ where: { status: "PAID" } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.inquiry.count({ where: { readAt: null, archived: false } }),
  ]);
  return { orders, reviews, inquiries };
}

export default async function PanelLayout({ children }: LayoutProps<"/admins">) {
  const admin = await requireAdmin();
  const [badges, settings] = await Promise.all([badgeCounts(), getSettings()]);

  return (
    <>
      <Sidebar badges={badges} siteName={settings.general.shortName} />
      <div className="lg:ps-64">
        <Topbar admin={{ name: admin.name, phone: admin.phone }} badges={badges} siteName={settings.general.shortName} />
        <main id="admin-main" className="mx-auto w-full max-w-[90rem] px-4 pt-6 pb-16 sm:px-6 lg:px-8">{children}</main>
      </div>
    </>
  );
}
