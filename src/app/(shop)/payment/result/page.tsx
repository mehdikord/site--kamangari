import type { Metadata } from "next";
import { ResultView } from "@/components/checkout/result-view";
import { EmptyState } from "@/components/shared/empty-state";
import { getBuyerOrder } from "@/server/queries/orders";

export const metadata: Metadata = { title: "نتیجه‌ی پرداخت", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function PaymentResultPage({ searchParams }: PageProps<"/payment/result">) {
  const order = await getBuyerOrder(await searchParams);
  return order ? <ResultView order={order} /> : <EmptyState title="سفارش پیدا نشد" text="پیوند نتیجه‌ی پرداخت کامل نیست." href="/track" action="پیگیری سفارش" />;
}
