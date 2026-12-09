"use client";

import { useMemo, useState } from "react";
import { Package, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";
import { ORDER_GROUPS, type OrderGroup, type OrderSummary } from "@/lib/account";
import { fa, latinDigits } from "@/lib/format";
import { OrderCard } from "./order-card";
import { EmptyPanel, PanelHead } from "./ui";

const TABS: { key: OrderGroup | "all"; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "current", label: "جاری" },
  { key: "unpaid", label: "در انتظار پرداخت" },
  { key: "delivered", label: "تحویل‌شده" },
  { key: "cancelled", label: "لغوشده" },
];

const inGroup = (order: OrderSummary, tab: OrderGroup | "all") => tab === "all" || (ORDER_GROUPS[tab] as string[]).includes(order.status);

export function OrdersView({ orders, initialTab }: { orders: OrderSummary[]; initialTab: string }) {
  const [tab, setTab] = useState<OrderGroup | "all">(() => (TABS.some((t) => t.key === initialTab) ? (initialTab as OrderGroup) : "all"));
  const [query, setQuery] = useState("");

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, orders.filter((o) => inGroup(o, t.key)).length])), [orders]);
  const needle = latinDigits(query).trim().toUpperCase();
  const shown = orders.filter((o) => inGroup(o, tab) && (!needle || o.code.includes(needle)));

  const selectTab = (key: OrderGroup | "all") => {
    setTab(key);
    const url = new URL(window.location.href);
    if (key === "all") url.searchParams.delete("tab");
    else url.searchParams.set("tab", key);
    window.history.replaceState(null, "", url);
  };

  return (
    <div>
      <PanelHead title="سفارش‌ها" text="وضعیت ارسال، فاکتور و جزئیات هر سفارش را از اینجا ببینید.">
        {orders.length > 3 && (
          <label className="relative w-full sm:w-60">
            <span className="sr-only">جست‌وجوی شماره‌ی سفارش</span>
            <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="شماره‌ی سفارش" className="h-10 w-full rounded-xl border border-input bg-white pr-9 pl-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:text-sm" />
          </label>
        )}
      </PanelHead>

      <div role="tablist" aria-label="دسته‌ی سفارش‌ها" className="no-scrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto border-b px-4 lg:mx-0 lg:px-0">
        {TABS.map(({ key, label }) => {
          const active = tab === key;
          return (
            <button key={key} role="tab" type="button" aria-selected={active} onClick={() => selectTab(key)} className={cn("relative flex h-11 shrink-0 items-center gap-1.5 px-3 text-xs whitespace-nowrap transition-colors", active ? "font-bold text-foreground" : "text-muted-foreground hover:text-foreground")}>
              {label}
              <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1 text-[0.65rem]", active ? "bg-carbon text-white" : "bg-mist")}>{fa(counts[key])}</span>
              {active && <motion.span layoutId="orders-tab" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" transition={{ type: "spring", bounce: 0.2, duration: 0.4 }} />}
            </button>
          );
        })}
      </div>

      {shown.length ? (
        <motion.ul layout className="grid gap-3 xl:grid-cols-2">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((order) => (
              <motion.li key={order.code} layout initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.18 }}>
                <OrderCard order={order} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : orders.length ? (
        <EmptyPanel icon={Package} title={needle ? "سفارشی با این شماره پیدا نشد" : "سفارشی در این دسته نیست"} text={needle ? "شماره را مثل KM-12345678 وارد کنید." : "دسته‌ی دیگری را انتخاب کنید."} />
      ) : (
        <EmptyPanel icon={Package} title="هنوز سفارشی ثبت نکرده‌اید" text="بعد از اولین خرید، وضعیت ارسال و فاکتور هر سفارش اینجا نمایش داده می‌شود." href="/shop" action="دیدن محصولات" />
      )}
    </div>
  );
}
