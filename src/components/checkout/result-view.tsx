"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { faText, toman } from "@/lib/format";
import { orderHref, type OrderView } from "@/lib/order-view";
import { useReady, useShop } from "@/lib/store";

export function ResultView({ order }: { order: OrderView }) {
  const ready = useReady();
  const removePurchased = useShop((s) => s.removePurchased);
  const paid = order.status !== "PENDING_PAYMENT" && order.status !== "FAILED" && order.status !== "CANCELLED";

  // what was paid for leaves the cart; anything added afterwards stays
  useEffect(() => {
    if (!ready || !paid) return;
    // only once per order, so opening this page again later never touches a new cart
    const mark = `kamangiri-settled:${order.code}`;
    try {
      if (localStorage.getItem(mark)) return;
      localStorage.setItem(mark, "1");
    } catch {
      // storage blocked: clearing more than once is the lesser evil
    }
    removePurchased(order.items.filter((i) => i.productId).map((i) => ({ id: i.productId!, option: i.option, qty: i.qty })));
  }, [ready, paid, order, removePurchased]);

  if (order.status === "PENDING_PAYMENT") return <EmptyState title="نتیجه‌ای ثبت نشده است" text="پرداختی برای این سفارش انجام نشده است." href={orderHref("/invoice", order)} action="مشاهده‌ی فاکتور" />;

  return (
    <div className="shell grid min-h-[60svh] place-items-center py-10 text-center">
      <div className="w-full max-w-sm rounded-2xl border p-6">
        <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.35, visualDuration: 0.7 }} className={`mx-auto grid size-16 place-items-center rounded-full text-white ${paid ? "bg-success" : "bg-danger"}`}>
          {paid ? <Check className="size-8" strokeWidth={2.5} /> : <X className="size-8" strokeWidth={2.5} />}
        </motion.div>
        <h1 className="heading mt-3 text-lg" role="status">{paid ? "سفارش شما با موفقیت ثبت شد" : "پرداخت انجام نشد"}</h1>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">
          {paid ? "مراحل آماده‌سازی و ارسال از بخش پیگیری سفارش قابل مشاهده است." : "سبد خرید شما حفظ شده است و امکان پرداخت مجدد وجود دارد."}
        </p>
        <dl className="my-4 space-y-2 rounded-xl bg-mist p-3 text-xs">
          <div className="flex justify-between"><dt>شماره‌ی سفارش</dt><dd dir="ltr">{order.code}</dd></div>
          <div className="flex justify-between"><dt>مبلغ</dt><dd>{toman(order.totals.total)}</dd></div>
          {order.reference && <div className="flex justify-between"><dt>کد پیگیری پرداخت</dt><dd dir="ltr">{faText(order.reference)}</dd></div>}
        </dl>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button asChild variant="brand">
            <Link href={paid ? `/track?code=${order.code}` : orderHref("/payment", order)}>{paid ? "پیگیری سفارش" : "پرداخت مجدد"}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={orderHref("/invoice", order)}>مشاهده‌ی فاکتور</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
