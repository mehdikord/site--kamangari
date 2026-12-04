import type { Metadata } from "next";
import { StorefrontShell } from "@/components/layout/storefront-shell";
import { EmptyState } from "@/components/shared/empty-state";

export const metadata: Metadata = { title: "صفحه پیدا نشد", robots: { index: false } };

/** Addresses that match no route: shown with the storefront's header and footer. */
export default function NotFound() {
  return (
    <StorefrontShell>
      <EmptyState title="صفحه‌ی موردنظر یافت نشد" text="لطفاً نشانی را بررسی کنید یا به فروشگاه مراجعه کنید." />
    </StorefrontShell>
  );
}
