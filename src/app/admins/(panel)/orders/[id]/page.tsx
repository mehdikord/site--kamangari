import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Badge, Card, PageHeader, Thumb } from "@/components/admin/ui";
import { NEXT_STATUSES, ORDER_STATUS } from "@/lib/admin/order-status";
import { fa, faDate, faText } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { db } from "@/server/db";
import { OrderMetaForm, StatusPanel } from "./order-panels";

export const metadata: Metadata = { title: "جزئیات سفارش" };

function Money({ value, negative }: { value: bigint | number; negative?: boolean }) {
  return (
    <span className="tabular-nums">
      {negative && Number(value) > 0 ? "−" : ""}
      {fa(Number(value))} <span className="text-[0.7rem] text-muted-foreground">تومان</span>
    </span>
  );
}

function Row({ label, children, strong }: { label: React.ReactNode; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className={strong ? "flex items-center justify-between gap-4 border-t pt-3 text-sm font-bold" : "flex items-center justify-between gap-4 text-[0.8125rem]"}>
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default async function OrderPage({ params }: PageProps<"/admins/orders/[id]">) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();

  const order = await db.order.findUnique({
    where: { id: BigInt(id) },
    include: {
      items: { orderBy: { id: "asc" } },
      history: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { admin: { select: { name: true } } } },
    },
  });
  if (!order) notFound();

  const status = ORDER_STATUS[order.status];
  const savings = Number(order.productSaving + order.bulkSaving);

  return (
    <>
      <PageHeader
        back={{ href: "/admins/orders", label: "سفارش‌ها" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>سفارش <span dir="ltr" className="font-mono">{order.code}</span></span>
            <Badge tone={status.tone} dot>{status.label}</Badge>
          </span>
        }
        description={`ثبت‌شده در ${faDate(order.createdAt.getTime())}`}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card title={`اقلام سفارش (${fa(order.itemsCount)} عدد)`} bodyClassName="p-0">
            <ul className="divide-y">
              {order.items.map((item) => (
                <li key={String(item.id)} className="flex items-center gap-3 px-5 py-3.5">
                  <Thumb src={item.imagePath ? mediaUrl(item.imagePath) : null} className="size-12" />
                  <div className="min-w-0 flex-1">
                    {item.productId ? (
                      <Link href={`/admins/products/${item.productId}`} className="line-clamp-1 text-[0.8125rem] font-semibold hover:text-brand">{item.productName}</Link>
                    ) : (
                      <p className="line-clamp-1 text-[0.8125rem] font-semibold">{item.productName} <span className="text-[0.7rem] font-normal text-muted-foreground">(محصول حذف شده)</span></p>
                    )}
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.7rem] text-muted-foreground">
                      {item.optionLabel && <span>{item.optionLabel}</span>}
                      <span>{fa(item.quantity)} × {fa(item.unitPrice)} تومان</span>
                      {item.bulkApplied && <Badge tone="brand" className="h-5">تخفیف عمده</Badge>}
                    </p>
                  </div>
                  <p className="text-[0.8125rem] font-semibold whitespace-nowrap"><Money value={item.total} /></p>
                </li>
              ))}
            </ul>
            <dl className="space-y-2.5 border-t bg-mist/40 px-5 py-4">
              <Row label="جمع قیمت کالاها"><Money value={order.listTotal} /></Row>
              {savings > 0 && <Row label="تخفیف کالاها و عمده"><span className="text-success"><Money value={savings} negative /></span></Row>}
              {order.couponSaving > 0 && (
                <Row label={<>کد تخفیف {order.couponCode && <span dir="ltr" className="font-mono text-foreground">{order.couponCode}</span>}</>}>
                  <span className="text-success"><Money value={order.couponSaving} negative /></span>
                </Row>
              )}
              <Row label={`ارسال (${order.shippingName})`}>{order.shippingCost > 0 ? <Money value={order.shippingCost} /> : <span className="text-success">رایگان</span>}</Row>
              <Row label="مبلغ قابل پرداخت" strong><Money value={order.total} /></Row>
            </dl>
          </Card>

          {order.customerNote && (
            <Card title="یادداشت مشتری">
              <p className="text-[0.8125rem] leading-7 whitespace-pre-line">{order.customerNote}</p>
            </Card>
          )}

          <Card title="تاریخچه‌ی وضعیت">
            {order.history.length === 0 ? (
              <p className="text-xs text-muted-foreground">هنوز تغییری ثبت نشده است.</p>
            ) : (
              <ol className="relative space-y-5 before:absolute before:inset-y-1 before:start-[5px] before:w-px before:bg-border">
                {order.history.map((h, i) => (
                  <li key={String(h.id)} className="relative ps-6">
                    <span className={i === 0 ? "absolute start-0 top-1.5 size-[11px] rounded-full bg-brand ring-4 ring-accent" : "absolute start-0 top-1.5 size-[11px] rounded-full border-2 border-border bg-white"} aria-hidden="true" />
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[0.8125rem] font-semibold">{ORDER_STATUS[h.status].label}</span>
                      <span className="text-[0.7rem] text-muted-foreground">{faDate(h.createdAt.getTime())}</span>
                    </div>
                    <p className="mt-0.5 text-[0.7rem] text-muted-foreground">{h.admin ? `توسط ${h.admin.name}` : "خریدار/سیستم"}</p>
                    {h.note && <p className="mt-1.5 rounded-xl bg-mist px-3 py-2 text-xs leading-6 whitespace-pre-line">{h.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-20">
          <StatusPanel id={Number(order.id)} status={order.status} next={NEXT_STATUSES[order.status]} />

          <Card title="مشتری و نشانی">
            <dl className="space-y-3 text-[0.8125rem]">
              <div>
                <dt className="text-[0.7rem] text-muted-foreground">گیرنده</dt>
                <dd className="font-semibold">{order.firstName} {order.lastName}</dd>
              </div>
              <div>
                <dt className="text-[0.7rem] text-muted-foreground">موبایل</dt>
                <dd><a href={`tel:${order.mobile}`} dir="ltr" className="font-semibold hover:text-brand">{faText(order.mobile)}</a></dd>
              </div>
              <div>
                <dt className="text-[0.7rem] text-muted-foreground">نشانی</dt>
                <dd className="leading-7">{order.province}، {order.city}، {order.address}</dd>
              </div>
              <div>
                <dt className="text-[0.7rem] text-muted-foreground">کد پستی</dt>
                <dd dir="ltr" className="text-end font-mono">{faText(order.postalCode)}</dd>
              </div>
            </dl>
            <Link href={`/admins/orders?q=${order.mobile}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
              سفارش‌های دیگر این مشتری <ExternalLink className="size-3" aria-hidden="true" />
            </Link>
          </Card>

          <Card title="پرداخت">
            <dl className="space-y-2.5">
              <Row label="وضعیت">{order.paidAt ? <span className="font-semibold text-success">پرداخت‌شده</span> : <span className="text-muted-foreground">پرداخت نشده</span>}</Row>
              {order.paidAt && <Row label="زمان پرداخت"><span className="text-xs">{faDate(order.paidAt.getTime())}</span></Row>}
              {order.paymentReference && <Row label="شماره‌ی پیگیری"><span dir="ltr" className="font-mono text-xs">{order.paymentReference}</span></Row>}
              {order.ipAddress && <Row label="IP ثبت"><span dir="ltr" className="font-mono text-xs">{order.ipAddress}</span></Row>}
            </dl>
          </Card>

          <OrderMetaForm id={Number(order.id)} trackingCode={order.trackingCode ?? ""} adminNote={order.adminNote ?? ""} />
        </div>
      </div>
    </>
  );
}
