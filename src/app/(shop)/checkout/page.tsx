import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/checkout-view";
import { Steps } from "@/components/checkout/steps";
import { PageHead } from "@/components/shared/page-head";
import { currentUser } from "@/server/auth/user-session";
import { getAddresses, getLocations } from "@/server/queries/account";

export const metadata: Metadata = { title: "تسویه حساب", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const [user, locations] = await Promise.all([currentUser(), getLocations()]);
  const account = user ? { self: { firstName: user.firstName ?? "", lastName: user.lastName ?? "", mobile: user.mobile }, addresses: await getAddresses(user.id) } : null;
  return (
    <>
      <PageHead title="تسویه حساب" crumbs={[{ label: "سبد خرید", href: "/cart" }, { label: "تسویه حساب" }]}>
        <Steps current={1} />
      </PageHead>
      <CheckoutView locations={locations} account={account} />
    </>
  );
}
