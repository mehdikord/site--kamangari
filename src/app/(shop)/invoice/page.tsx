import type { Metadata } from "next";
import { InvoiceView } from "@/components/checkout/invoice-view";
import { Steps } from "@/components/checkout/steps";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHead } from "@/components/shared/page-head";
import { getBuyerOrder } from "@/server/queries/orders";

export const metadata: Metadata = { title: "فاکتور سفارش", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function InvoicePage({ searchParams }: PageProps<"/invoice">) {
  const order = await getBuyerOrder(await searchParams);
  return (
    <>
      <PageHead title="فاکتور و جزییات پرداخت" className="no-print">
        <Steps current={2} />
      </PageHead>
      {order ? <InvoiceView order={order} /> : <EmptyState title="فاکتوری یافت نشد" text="پیوند فاکتور کامل نیست یا منقضی شده است. برای پیگیری از شماره‌ی سفارش و موبایل استفاده کنید." href="/track" action="پیگیری سفارش" />}
    </>
  );
}
