import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, Inbox, PackagePlus, ReceiptText, ShoppingBag, Star, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { ORDER_STATUS, REVENUE_STATUSES } from "@/lib/admin/order-status";
import { fa, faDate, toman } from "@/lib/format";
import { requireAdmin } from "@/server/auth/session";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "داشبورد" };

const DAY = 86_400_000;

function startOfTehranDay(offsetDays = 0) {
  // Tehran is UTC+3:30 all year
  const now = Date.now() + 3.5 * 3600_000;
  return new Date(Math.floor(now / DAY) * DAY - 3.5 * 3600_000 - offsetDays * DAY);
}

function Stat({ icon: Icon, label, value, note, href, tone = "neutral" }: { icon: LucideIcon; label: string; value: string; note?: string; href?: string; tone?: "neutral" | "brand" | "warning" }) {
  const body = (
    <div className="flex h-full items-start gap-3.5 rounded-2xl border bg-white p-4 transition-shadow hover:shadow-[0_10px_30px_-18px_rgb(21_23_28/0.35)]">
      <span className={tone === "brand" ? "grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-brand" : tone === "warning" ? "grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff3dc] text-[#9a5b00]" : "grid size-10 shrink-0 place-items-center rounded-xl bg-mist text-carbon"}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="heading mt-0.5 truncate text-lg">{value}</p>
        {note && <p className="text-[0.7rem] text-muted-foreground">{note}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export default async function DashboardPage() {
  const admin = await requireAdmin();
  const today = startOfTehranDay();
  const from = startOfTehranDay(13);

  const [todayOrders, toProcess, products, lowStock, pendingReviews, unread, recent, window] = await Promise.all([
    db.order.aggregate({ where: { status: { in: REVENUE_STATUSES }, paidAt: { gte: today } }, _sum: { total: true }, _count: true }),
    db.order.count({ where: { status: "PAID" } }),
    db.product.groupBy({ by: ["status"], _count: true }),
    db.product.findMany({ where: { status: "PUBLISHED", stock: { lte: 5 } }, orderBy: { stock: "asc" }, take: 6, select: { id: true, name: true, stock: true } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.inquiry.count({ where: { readAt: null, archived: false } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 7, select: { id: true, code: true, firstName: true, lastName: true, total: true, status: true, createdAt: true } }),
    db.order.findMany({ where: { status: { in: REVENUE_STATUSES }, paidAt: { gte: from } }, select: { total: true, paidAt: true } }),
  ]);

  const published = products.find((p) => p.status === "PUBLISHED")?._count ?? 0;
  const allProducts = products.reduce((sum, p) => sum + p._count, 0);
  const days = Array.from({ length: 14 }, (_, i) => ({ start: from.getTime() + i * DAY, total: 0, count: 0 }));
  for (const order of window) {
    const index = Math.floor(((order.paidAt?.getTime() ?? 0) - from.getTime()) / DAY);
    if (days[index]) {
      days[index].total += Number(order.total);
      days[index].count += 1;
    }
  }
  const peak = Math.max(1, ...days.map((d) => d.total));
  const fortnight = days.reduce((sum, d) => sum + d.total, 0);
  const dayName = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "short", timeZone: "Asia/Tehran" });
  const dayNum = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "short", timeZone: "Asia/Tehran" });

  return (
    <>
      <PageHeader
        title={`سلام ${admin.name}`}
        description={new Intl.DateTimeFormat("fa-IR-u-ca-persian", { dateStyle: "full", timeZone: "Asia/Tehran" }).format(new Date())}
        actions={
          <>
            <Button asChild variant="outline"><Link href="/admins/orders">سفارش‌ها</Link></Button>
            <Button asChild variant="brand"><Link href="/admins/products/new"><PackagePlus />محصول جدید</Link></Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Wallet} tone="brand" label="فروش امروز" value={toman(Number(todayOrders._sum.total ?? 0))} note={`${fa(todayOrders._count)} سفارش پرداخت‌شده`} href="/admins/orders" />
        <Stat icon={ReceiptText} label="منتظر پردازش" value={`${fa(toProcess)} سفارش`} note="پرداخت‌شده و هنوز ارسال‌نشده" href="/admins/orders?status=PAID" tone={toProcess ? "warning" : "neutral"} />
        <Stat icon={ShoppingBag} label="محصولات منتشرشده" value={fa(published)} note={`از ${fa(allProducts)} محصول`} href="/admins/products" />
        <Stat icon={Inbox} label="نیازمند رسیدگی" value={`${fa(pendingReviews + unread)} مورد`} note={`${fa(pendingReviews)} نظر · ${fa(unread)} پیام`} href={pendingReviews ? "/admins/reviews?status=PENDING" : "/admins/inquiries"} tone={pendingReviews + unread ? "warning" : "neutral"} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title="فروش چهارده روز اخیر" description={`مجموع ${toman(fortnight)}`} actions={<TrendingUp className="size-4 text-muted-foreground" aria-hidden="true" />}>
          <figure>
            <div className="flex h-48 items-end gap-1.5 sm:gap-2" role="img" aria-label="نمودار فروش روزانه">
              {days.map((d) => (
                <div key={d.start} className="group relative flex h-full flex-1 flex-col justify-end">
                  <div className="rounded-t-md bg-carbon/85 transition-colors group-hover:bg-brand" style={{ height: `${Math.max(d.total ? 6 : 2, (d.total / peak) * 100)}%`, opacity: d.total ? 1 : 0.25 }} />
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg bg-carbon px-2.5 py-1.5 text-[0.68rem] whitespace-nowrap text-white group-hover:block">
                    {dayNum.format(d.start)} · {toman(d.total)} · {fa(d.count)} سفارش
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5 text-center text-[0.62rem] text-muted-foreground sm:gap-2">
              {days.map((d) => <span key={d.start} className="flex-1 truncate">{dayName.format(d.start)}</span>)}
            </div>
          </figure>
        </Card>

        <Card title="موجودی رو به اتمام" description="محصولات منتشرشده با موجودی ۵ یا کمتر" bodyClassName="p-2">
          {lowStock.length ? (
            <ul>
              {lowStock.map((p) => (
                <li key={String(p.id)}>
                  <Link href={`/admins/products/${p.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.8125rem] hover:bg-mist">
                    <AlertTriangle className={p.stock === 0 ? "size-4 shrink-0 text-danger" : "size-4 shrink-0 text-[#c27c0e]"} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <Badge tone={p.stock === 0 ? "danger" : "warning"}>{p.stock === 0 ? "ناموجود" : `${fa(p.stock)} عدد`}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="موجودی همه‌ی محصولات کافی است" />
          )}
        </Card>
      </div>

      <Card className="mt-4" title="آخرین سفارش‌ها" actions={<Link href="/admins/orders" className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline">همه‌ی سفارش‌ها<ArrowLeft className="size-3.5" /></Link>} bodyClassName="p-0">
        {recent.length ? (
          <ul className="divide-y">
            {recent.map((o) => (
              <li key={String(o.id)}>
                <Link href={`/admins/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[0.8125rem] hover:bg-mist/50">
                  <span dir="ltr" className="w-28 font-mono text-xs font-semibold">{o.code}</span>
                  <span className="min-w-0 flex-1 truncate">{o.firstName} {o.lastName}</span>
                  <span className="text-xs text-muted-foreground max-sm:hidden">{faDate(o.createdAt.getTime())}</span>
                  <Badge tone={ORDER_STATUS[o.status].tone} dot>{ORDER_STATUS[o.status].label}</Badge>
                  <span className="w-32 text-end font-semibold">{toman(Number(o.total))}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={ReceiptText} title="هنوز سفارشی ثبت نشده است" text="سفارش‌های فروشگاه پس از ثبت در اینجا نمایش داده می‌شوند." />
        )}
      </Card>

      {pendingReviews > 0 && (
        <Link href="/admins/reviews?status=PENDING" className="mt-4 flex items-center gap-3 rounded-2xl border border-star/40 bg-[#fffaf0] px-5 py-3.5 text-[0.8125rem] hover:bg-[#fff5e0]">
          <Star className="size-4 fill-star text-star" aria-hidden="true" />
          {fa(pendingReviews)} نظر جدید منتظر بررسی است.
          <ArrowLeft className="ms-auto size-4" aria-hidden="true" />
        </Link>
      )}
    </>
  );
}
