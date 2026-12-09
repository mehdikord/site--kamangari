import Link from "next/link";
import { Download, ReceiptText } from "lucide-react";
import { cn } from "cn";
import type { OrderSummary } from "@/lib/account";
import { faDay, faText, toman } from "@/lib/format";
import { orderHref } from "@/lib/order-view";
import { EmptyPanel, PanelHead } from "./ui";

const kind = (order: OrderSummary) =>
  order.status === "CANCELLED" ? { label: "باطل‌شده", tone: "text-muted-foreground" } : order.paidAt ? { label: "فاکتور فروش", tone: "text-success" } : { label: "پیش‌فاکتور", tone: "text-[#8a5300]" };

export function InvoicesView({ orders }: { orders: OrderSummary[] }) {
  const paid = orders.filter((o) => o.paidAt && o.status !== "CANCELLED");
  const total = paid.reduce((sum, o) => sum + o.total, 0);

  return (
    <div>
      <PanelHead title="فاکتورها" text="فاکتور رسمی هر خرید پرداخت‌شده و پیش‌فاکتور سفارش‌های پرداخت‌نشده. هر کدام را می‌توانید باز کنید و چاپ کنید.">
        {paid.length > 0 && (
          <p className="rounded-xl bg-mist px-3.5 py-2 text-xs">
            جمع پرداختی‌ها: <span className="font-extrabold heading">{toman(total)}</span>
          </p>
        )}
      </PanelHead>

      {!orders.length ? (
        <EmptyPanel icon={ReceiptText} title="هنوز فاکتوری ندارید" text="با ثبت هر سفارش، فاکتور آن اینجا ذخیره می‌شود." href="/shop" action="دیدن محصولات" />
      ) : (
        <>
          {/* phones: one row per invoice */}
          <ul className="divide-y rounded-2xl border sm:hidden">
            {orders.map((order) => {
              const { label, tone } = kind(order);
              return (
                <li key={order.code}>
                  <Link href={orderHref("/invoice", order)} className="flex items-center gap-3 p-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mist">
                      <ReceiptText className="size-4.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span dir="ltr" className="block text-end text-[0.8125rem] font-bold">{order.code}</span>
                      <span className="block text-[0.7rem] text-muted-foreground">{faDay(order.createdAt)}</span>
                    </span>
                    <span className="text-end">
                      <span className="block text-[0.8125rem] font-bold whitespace-nowrap">{toman(order.total)}</span>
                      <span className={cn("block text-[0.7rem] font-semibold", tone)}>{label}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-hidden rounded-2xl border sm:block">
            <table className="w-full text-xs">
              <thead className="bg-mist text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">شماره</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">تاریخ</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">نوع</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">کد پیگیری پرداخت</th>
                  <th scope="col" className="px-4 py-3 text-start font-semibold">مبلغ</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">عملیات</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders.map((order) => {
                  const { label, tone } = kind(order);
                  return (
                    <tr key={order.code} className="transition-colors hover:bg-mist/60">
                      <td className="px-4 py-3.5 font-bold"><Link href={`/users/orders/${order.code}`} dir="ltr" className="hover:text-brand">{order.code}</Link></td>
                      <td className="px-4 py-3.5 text-muted-foreground">{faDay(order.createdAt)}</td>
                      <td className={cn("px-4 py-3.5 font-semibold", tone)}>{label}</td>
                      <td className="px-4 py-3.5 text-muted-foreground" dir="ltr">{order.reference ? faText(order.reference) : "—"}</td>
                      <td className="px-4 py-3.5 font-bold whitespace-nowrap">{toman(order.total)}</td>
                      <td className="px-4 py-3.5 text-end">
                        <Link href={orderHref("/invoice", order)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-semibold transition-colors hover:border-carbon">
                          <Download className="size-3.5" aria-hidden="true" />
                          مشاهده و چاپ
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
