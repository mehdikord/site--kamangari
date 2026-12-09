"use client";

import Link from "next/link";
import { ChevronLeft, CreditCard, MapPin, Package, Plus, UserRoundPen } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "cn";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { Button } from "@/components/ui/button";
import type { AddressView, OrderSummary, ProfileView } from "@/lib/account";
import { fa, faText, toman } from "@/lib/format";
import { orderHref, STAGE_OF, TRACK_STAGES } from "@/lib/order-view";
import { OrderCard } from "./order-card";
import { EmptyPanel } from "./ui";

interface Props {
  profile: ProfileView;
  completion: number;
  stats: { orders: number; current: number; delivered: number; unpaid: number; spent: number; saved: number; favorites: number; reviews: number; addresses: number };
  defaultAddress: AddressView | null;
  active: OrderSummary | null;
  recent: OrderSummary[];
}

const EASE = [0.22, 1, 0.36, 1] as const;

/** The coal line: how far the order in flight has come, drawn once when the page opens. */
function OrderProgress({ order }: { order: OrderSummary }) {
  const stage = Math.max(0, STAGE_OF[order.status]);
  const last = TRACK_STAGES.length - 1;
  return (
    <div className="mt-6">
      <div className="relative mx-2 h-1 rounded-full bg-white/12">
        <motion.div
          className="absolute inset-y-0 start-0 origin-right rounded-full bg-linear-to-l from-brand to-flare shadow-[0_0_18px_rgb(255_122_69/0.8)]"
          style={{ width: `${(stage / last) * 100}%` }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.1, delay: 0.25, ease: EASE }}
        />
        {TRACK_STAGES.map((label, i) => (
          <motion.span
            key={label}
            className={cn("absolute top-1/2 size-3 -translate-y-1/2 rounded-full ring-4 ring-carbon", i <= stage ? "bg-flare" : "bg-[#3a3e48]")}
            style={{ insetInlineStart: `calc(${(i / last) * 100}% - 0.375rem)` }}
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.25 + (i / last) * 1.1 * (i <= stage ? 1 : 0), duration: 0.3 }}
          />
        ))}
      </div>
      <ol className="mt-3 grid grid-cols-5 text-[0.65rem] leading-5 text-white/50 sm:text-[0.7rem]">
        {TRACK_STAGES.map((label, i) => (
          <li key={label} aria-current={i === stage ? "step" : undefined} className={cn("px-0.5 first:text-start last:text-end [&:not(:first-child):not(:last-child)]:text-center", i === stage ? "font-bold text-white" : "max-sm:invisible")}>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Hero({ profile, active, stats }: Pick<Props, "profile" | "active" | "stats">) {
  const name = profile.firstName || "دوست عزیز";
  const payable = active && (active.status === "PENDING_PAYMENT" || active.status === "FAILED");
  return (
    <section aria-labelledby="hello" className="ember rounded-[1.75rem] p-5 sm:p-7">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }}>
        <h1 id="hello" className="heading text-xl sm:text-2xl">سلام {name}</h1>
        {active ? (
          <p className="mt-1 text-sm text-white/70">
            سفارش{" "}
            <Link href={`/users/orders/${active.code}`} dir="ltr" className="font-bold text-white underline decoration-white/30 underline-offset-4 hover:decoration-flare">{active.code}</Link>
            {payable ? " منتظر پرداخت شماست." : ` در مرحله‌ی «${TRACK_STAGES[STAGE_OF[active.status]]}» است.`}
          </p>
        ) : (
          <p className="mt-1 text-sm text-white/70">{stats.orders ? "همه‌ی سفارش‌هایتان به مقصد رسیده‌اند. سفارش در جریانی ندارید." : "هنوز سفارشی ثبت نکرده‌اید. از ویترین فروشگاه شروع کنید."}</p>
        )}
      </motion.div>

      {active && !payable && <OrderProgress order={active} />}

      <div className="mt-6 flex flex-wrap gap-2">
        {payable ? (
          <Button asChild variant="brand" className="h-11 rounded-xl px-5">
            <Link href={orderHref("/payment", active)}>
              <CreditCard />
              پرداخت {toman(active.total)}
            </Link>
          </Button>
        ) : active ? (
          <Button asChild className="h-11 rounded-xl bg-white px-5 text-carbon hover:bg-white/90">
            <Link href={`/users/orders/${active.code}`}>جزئیات و پیگیری سفارش</Link>
          </Button>
        ) : (
          <Button asChild className="h-11 rounded-xl bg-white px-5 text-carbon hover:bg-white/90">
            <Link href="/shop">رفتن به فروشگاه</Link>
          </Button>
        )}
        <Button asChild variant="ghostDark" className="h-11 rounded-xl px-4">
          <Link href="/users/orders">همه‌ی سفارش‌ها</Link>
        </Button>
      </div>
    </section>
  );
}

/** Four account figures read as one line, split by hairlines rather than boxed separately. */
function Ledger({ stats }: Pick<Props, "stats">) {
  const items = [
    ["سفارش‌ها", fa(stats.orders), "/users/orders"],
    ["در جریان", fa(stats.current), "/users/orders?tab=current"],
    ["مجموع خرید", toman(stats.spent), "/users/invoices"],
    ["صرفه‌جویی شما", toman(stats.saved), "/users/invoices"],
  ] as const;
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border sm:grid-cols-4">
      {items.map(([label, value, href], i) => (
        <Link key={label} href={href} className={cn("px-4 py-3.5 transition-colors hover:bg-mist sm:py-4", i % 2 === 1 && "border-s", i > 1 && "max-sm:border-t", i > 0 && "sm:border-s")}>
          <dt className="text-[0.7rem] text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 truncate text-sm font-extrabold heading sm:text-base">{value}</dd>
        </Link>
      ))}
    </dl>
  );
}

function CompletionMeter({ value }: { value: number }) {
  const r = 22;
  const length = 2 * Math.PI * r;
  return (
    <Link href="/users/profile" className="flex items-center gap-4 rounded-2xl border p-4 transition-colors hover:border-input">
      <svg viewBox="0 0 52 52" className="size-14 shrink-0 -rotate-90" aria-hidden="true">
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--mist)" strokeWidth="5" />
        <motion.circle cx="26" cy="26" r={r} fill="none" stroke="var(--brand)" strokeWidth="5" strokeLinecap="round" strokeDasharray={length} initial={{ strokeDashoffset: length }} animate={{ strokeDashoffset: length * (1 - value / 100) }} transition={{ duration: 0.9, delay: 0.3, ease: EASE }} />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8125rem] font-bold">اطلاعات حساب {fa(value)}٪ کامل است</p>
        <p className="mt-0.5 text-xs leading-5 text-muted-foreground">با تکمیل نام، کد ملی و تاریخ تولد، فاکتور رسمی به نام خودتان صادر می‌شود.</p>
      </div>
      <UserRoundPen className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

function AddressCard({ address }: { address: AddressView | null }) {
  if (!address) {
    return (
      <Link href="/users/addresses?new=1" className="flex items-center gap-3 rounded-2xl border border-dashed p-4 text-[0.8125rem] transition-colors hover:border-input hover:bg-mist">
        <span className="grid size-10 place-items-center rounded-xl bg-mist">
          <Plus className="size-4.5" aria-hidden="true" />
        </span>
        <span className="flex-1">
          <span className="block font-bold">افزودن نشانی تحویل</span>
          <span className="block text-xs text-muted-foreground">برای ثبت سفارش سریع‌تر</span>
        </span>
      </Link>
    );
  }
  return (
    <div className="rounded-2xl border p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[0.8125rem] font-bold">
          <MapPin className="size-4 text-brand" aria-hidden="true" />
          {address.title || "نشانی پیش‌فرض"}
        </p>
        <Link href="/users/addresses" className="flex items-center text-xs text-muted-foreground hover:text-foreground">
          مدیریت
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <p className="mt-2 line-clamp-2 text-xs leading-6 text-muted-foreground">
        {address.province}، {address.city}، {address.address}
      </p>
      <p className="mt-1 text-xs">
        {address.receiverFirstName} {address.receiverLastName} <span dir="ltr" className="text-muted-foreground">{faText(address.receiverMobile)}</span>
      </p>
    </div>
  );
}

export function DashboardView(props: Props) {
  const { stats, recent, completion, defaultAddress } = props;
  return (
    <div className="space-y-5 lg:space-y-6">
      <Hero {...props} />
      <Ledger stats={stats} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-6">
        <section aria-labelledby="recent-orders">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="recent-orders" className="heading text-base">آخرین سفارش‌ها</h2>
            {recent.length > 0 && (
              <Link href="/users/orders" className="flex items-center text-xs font-semibold text-brand">
                همه
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
          {recent.length ? (
            <ul className="space-y-3">
              {recent.map((order) => (
                <li key={order.code}><OrderCard order={order} /></li>
              ))}
            </ul>
          ) : (
            <EmptyPanel icon={Package} title="هنوز سفارشی ندارید" text="سفارش‌هایی که ثبت کنید، با وضعیت ارسال و فاکتورشان اینجا می‌آیند." href="/shop" action="دیدن محصولات" />
          )}
        </section>

        <aside className="space-y-3 lg:pt-10" aria-label="خلاصه‌ی حساب">
          {completion < 100 && <CompletionMeter value={completion} />}
          <AddressCard address={defaultAddress} />
        </aside>
      </div>

      <RecentlyViewed className="pt-2" />
    </div>
  );
}
