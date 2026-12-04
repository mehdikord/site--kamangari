"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { toman } from "@/lib/format";
import { orderHref, type OrderView } from "@/lib/order-view";
import { simulatePayment } from "@/server/storefront-actions";

export function PaymentView({ order }: { order: OrderView }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const payable = order.status === "PENDING_PAYMENT" || order.status === "FAILED";

  if (!payable && !done) {
    return <EmptyState title="این سفارش نیازی به پرداخت ندارد" text="پرداخت این سفارش پیش‌تر انجام شده یا سفارش لغو شده است." href={orderHref("/invoice", order)} action="مشاهده‌ی فاکتور" />;
  }

  function pay(success: boolean) {
    start(async () => {
      const result = await simulatePayment({ order: order.code, key: order.key, success });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setDone(true);
      router.replace(orderHref("/payment/result", order));
    });
  }

  const busy = pending || done;
  return (
    <div className="shell max-w-md py-6 lg:py-10">
      <div className="rounded-2xl border p-5 text-center sm:p-6">
        <ShieldCheck className="mx-auto size-9 text-success" />
        <h2 className="heading mt-2 text-base">درگاه پرداخت آزمایشی</h2>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">تا اتصال درگاه بانکی، پرداخت در این مرحله شبیه‌سازی و نتیجه‌ی آن روی سرور ثبت می‌شود. اطلاعات کارتی دریافت نمی‌شود.</p>
        <dl className="my-4 space-y-2 rounded-xl bg-muted p-3 text-xs">
          <div className="flex justify-between"><dt>شماره‌ی سفارش</dt><dd dir="ltr">{order.code}</dd></div>
          <div className="flex justify-between"><dt>مبلغ</dt><dd className="text-sm font-bold">{toman(order.totals.total)}</dd></div>
        </dl>
        {busy ? (
          <p role="status" className="flex h-11 items-center justify-center gap-2 text-sm">
            <LoaderCircle className="animate-spin" />
            در حال ارتباط با درگاه
          </p>
        ) : (
          <div className="grid gap-2.5">
            <Button size="lg" variant="brand" onClick={() => pay(true)}>شبیه‌سازی پرداخت موفق</Button>
            <Button size="lg" variant="outline" onClick={() => pay(false)}>شبیه‌سازی پرداخت ناموفق</Button>
            <Button asChild variant="link"><Link href={orderHref("/invoice", order)}>بازگشت به فاکتور</Link></Button>
          </div>
        )}
      </div>
    </div>
  );
}
