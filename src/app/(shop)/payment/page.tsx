import type { Metadata } from "next";
import { PaymentView } from "@/components/checkout/payment-view";
import { Steps } from "@/components/checkout/steps";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHead } from "@/components/shared/page-head";
import { getBuyerOrder } from "@/server/queries/orders";

export const metadata: Metadata = { title: "پرداخت آنلاین", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function PaymentPage({ searchParams }: PageProps<"/payment">) {
  const order = await getBuyerOrder(await searchParams);
  return (
    <>
      <PageHead title="پرداخت آنلاین">
        <Steps current={3} />
      </PageHead>
      {order ? <PaymentView order={order} /> : <EmptyState title="سفارشی برای پرداخت وجود ندارد" text="لطفاً فرایند خرید را از سبد خرید آغاز کنید." href="/cart" action="مشاهده‌ی سبد خرید" />}
    </>
  );
}
