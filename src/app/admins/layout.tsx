import type { Metadata } from "next";
import { AdminProviders } from "@/components/admin/providers";

export const metadata: Metadata = {
  title: { default: "پنل مدیریت", template: "%s | پنل مدیریت" },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admins">) {
  return (
    <div className="admin-root min-h-svh bg-mist">
      <AdminProviders>{children}</AdminProviders>
    </div>
  );
}
