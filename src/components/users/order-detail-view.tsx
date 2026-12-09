"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Copy, CreditCard, FileText, MessageSquarePlus, RotateCcw, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { SummaryRows } from "@/components/checkout/summary";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/lib/catalog-client";
import { fa, faDate, faText, toman } from "@/lib/format";
import { BUYER_STATUS, orderHref, STAGE_OF, TRACK_STAGES } from "@/lib/order-view";
import { useShop } from "@/lib/store";
import type { AccountOrder } from "@/server/queries/account";
import { StatusChip } from "./ui";

function Stepper({ order }: { order: AccountOrder }) {
  const stage = STAGE_OF[order.status];
  if (stage < 0) {
    return (
      <p className="flex items-center gap-3 rounded-2xl bg-secondary p-4 text-[0.8125rem]">
        <span className="grid size-9 place-items-center rounded-full bg-white text-danger"><X className="size-4.5" aria-hidden="true" /></span>
        این سفارش لغو شده است. اگر مبلغی پرداخت کرده‌اید، طی ۷۲ ساعت کاری به حسابتان برمی‌گردد.
      </p>
    );
  }
  const reachedAt = (i: number) => order.history.findLast((h) => STAGE_OF[h.status] === i)?.at;
  return (
    <ol className="grid grid-cols-5 gap-1">
      {TRACK_STAGES.map((label, i) => {
        const done = i <= stage;
        const at = reachedAt(i);
        return (
          <li key={label} aria-current={i === stage ? "step" : undefined} className="flex min-w-0 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={cn("h-0.5 flex-1 rounded-full", i === 0 ? "invisible" : i <= stage ? "bg-success" : "bg-border")} />
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold", done ? "bg-success text-white" : "bg-mist text-muted-foreground", i === stage && "ring-4 ring-success/15")}>
                {done ? <Check className="size-4" aria-hidden="true" /> : fa(i + 1)}
              </span>
              <span className={cn("h-0.5 flex-1 rounded-full", i === TRACK_STAGES.length - 1 ? "invisible" : i < stage ? "bg-success" : "bg-border")} />
            </div>
            <span className={cn("mt-2 text-[0.65rem] leading-5 sm:text-xs", i === stage ? "font-bold" : "text-muted-foreground", i !== stage && "max-sm:sr-only")}>{label}</span>
            {at && i === stage && <span className="text-[0.6rem] text-muted-foreground sm:text-[0.65rem]">{faDate(at)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

function BuyAgain({ order }: { order: AccountOrder }) {
  const router = useRouter();
  const add = useShop((s) => s.add);
  const ids = [...new Set(order.items.flatMap((i) => (i.productId ? [i.productId] : [])))];
  const { byId, loaded } = useProducts(ids);
  const [busy, setBusy] = useState(false);
  if (!ids.length) return null;

  function run() {
    setBusy(true);
    let added = 0;
    for (const item of order.items) {
      const product = item.productId ? byId.get(item.productId) : undefined;
      if (!product) continue;
      // the option may have been removed since: fall back to the first one
      const option = product.options.find((o) => o.id === item.option) ?? product.options[0];
      added += add(product, option.id, item.qty);
    }
    setBusy(false);
    if (!added) return toast.error("کالاهای این سفارش در حال حاضر موجود نیستند.");
    toast.success(`${fa(added)} کالا به سبد خرید افزوده شد`, { action: { label: "مشاهده‌ی سبد", onClick: () => router.push("/cart") } });
  }

  return (
    <Button variant="outline" className="rounded-xl" disabled={!loaded || busy} onClick={run}>
      <RotateCcw />
      خرید دوباره
    </Button>
  );
}

function CopyCode({ value }: { value: string }) {
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(value).then(() => toast.success("کد رهگیری کپی شد"), () => undefined)}
      className="inline-flex items-center gap-1.5 rounded-lg bg-mist px-2 py-1 font-bold"
    >
      <span dir="ltr">{faText(value)}</span>
      <Copy className="size-3.5 text-muted-foreground" aria-label="کپی" />
    </button>
  );
}

export function OrderDetailView({ order }: { order: AccountOrder }) {
  const payable = order.status === "PENDING_PAYMENT" || order.status === "FAILED";
  const { customer } = order;
  return (
    <div>
      <Link href="/users/orders" className="-ms-2 mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-mist hover:text-foreground">
        <ArrowRight className="size-4" aria-hidden="true" />
        سفارش‌ها
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="heading text-lg lg:text-[1.375rem]">
              سفارش <span dir="ltr">{order.code}</span>
            </h1>
            <StatusChip status={order.status} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">ثبت در {faDate(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {payable && (
            <Button asChild variant="brand" className="rounded-xl">
              <Link href={orderHref("/payment", order)}>
                <CreditCard />
                پرداخت {toman(order.totals.total)}
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" className="rounded-xl">
            <Link href={orderHref("/invoice", order)}>
              <FileText />
              {payable ? "پیش‌فاکتور" : "فاکتور"}
            </Link>
          </Button>
          <BuyAgain order={order} />
        </div>
      </header>

      <section aria-label="مراحل سفارش" className="mt-5 rounded-2xl border p-4 sm:p-5">
        <Stepper order={order} />
        {order.trackingCode && (
          <p className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4 text-xs">
            <Truck className="size-4 text-brand" aria-hidden="true" />
            کد رهگیری مرسوله ({order.shippingName}):
            <CopyCode value={order.trackingCode} />
          </p>
        )}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section aria-labelledby="items-title" className="min-w-0">
          <h2 id="items-title" className="heading mb-3 text-base">کالاها <span className="text-xs font-normal text-muted-foreground">({fa(order.totals.count)} عدد)</span></h2>
          <ul className="divide-y rounded-2xl border">
            {order.items.map((item) => (
              <li key={item.key} className="flex gap-3 p-3 sm:p-4">
                <Link href={`/product/${item.slug}`} className="size-18 shrink-0 overflow-hidden rounded-xl bg-mist sm:size-20">
                  <Image src={item.image} alt="" width={80} height={80} className="size-full object-contain p-1.5" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link href={`/product/${item.slug}`} className="line-clamp-2 text-[0.8125rem] font-semibold hover:text-brand">{item.name}</Link>
                  {item.optionLabel && <span className="text-xs text-muted-foreground">{item.optionLabel}</span>}
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                    <span className="text-xs text-muted-foreground">
                      {fa(item.qty)} × {toman(item.unit)}
                      {item.bulkApplied && <span className="ms-1 text-success">با تخفیف عمده</span>}
                    </span>
                    <span className="text-[0.8125rem] font-bold whitespace-nowrap">{toman(item.total)}</span>
                  </div>
                  {order.status === "DELIVERED" && item.productId && (
                    <Link href={`/product/${item.slug}#reviews`} className="mt-2 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-brand">
                      <MessageSquarePlus className="size-3.5" aria-hidden="true" />
                      ثبت دیدگاه
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-4" aria-label="جزئیات تحویل و پرداخت">
          <section className="rounded-2xl border p-4 text-xs">
            <h2 className="heading mb-2 text-sm">تحویل گیرنده</h2>
            <p className="font-semibold">{customer.firstName} {customer.lastName} <span dir="ltr" className="font-normal text-muted-foreground">{faText(customer.mobile)}</span></p>
            <p className="mt-1.5 leading-6 text-muted-foreground">{customer.province}، {customer.city}، {customer.address}</p>
            <p className="mt-1 text-muted-foreground">کد پستی: <span dir="ltr">{faText(customer.postalCode)}</span></p>
            <p className="mt-1 text-muted-foreground">روش ارسال: {order.shippingName}</p>
            {customer.note && <p className="mt-2 rounded-lg bg-mist p-2 leading-6">{customer.note}</p>}
          </section>

          <section className="rounded-2xl border p-4">
            <h2 className="heading mb-3 text-sm">پرداخت</h2>
            <SummaryRows totals={order.totals} shippingLabel={order.shippingName} />
            {order.reference && <p className="mt-3 text-xs text-muted-foreground">کد پیگیری بانکی: <span dir="ltr" className="font-semibold text-foreground">{faText(order.reference)}</span></p>}
          </section>

          <section className="rounded-2xl border p-4">
            <h2 className="heading mb-3 text-sm">تاریخچه</h2>
            <ol className="space-y-3">
              {[...order.history].reverse().map((entry, i) => (
                <li key={entry.id} className="relative flex gap-3 text-xs">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", i === 0 ? "bg-brand ring-4 ring-accent" : "bg-input")} aria-hidden="true" />
                  <span>
                    <span className="block font-semibold">{BUYER_STATUS[entry.status]}</span>
                    {entry.note && <span className="block leading-5 text-muted-foreground">{entry.note}</span>}
                    <span className="block text-[0.7rem] text-muted-foreground">{faDate(entry.at)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
