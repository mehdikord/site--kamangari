import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OrderSummary } from "@/lib/account";
import { fa, faDay, toman } from "@/lib/format";
import { orderHref } from "@/lib/order-view";
import { StatusChip } from "./ui";

/** One order in a list: what was bought, when, its state and what it cost. */
export function OrderCard({ order }: { order: OrderSummary }) {
  const payable = order.status === "PENDING_PAYMENT" || order.status === "FAILED";
  return (
    <article className="group relative rounded-2xl border bg-white p-3.5 transition-colors hover:border-input sm:p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <StatusChip status={order.status} />
        <h3 className="text-[0.8125rem] font-bold">
          <Link href={`/users/orders/${order.code}`} className="after:absolute after:inset-0 after:rounded-2xl">
            <span dir="ltr">{order.code}</span>
          </Link>
        </h3>
        <span className="text-xs text-muted-foreground">{faDay(order.createdAt)}</span>
        <ChevronLeft className="ms-auto size-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <ul className="flex -space-x-3 space-x-reverse" aria-label="کالاهای سفارش">
          {order.images.map((image, i) => (
            <li key={`${image.src}:${i}`} className="size-14 overflow-hidden rounded-xl bg-mist ring-3 ring-white sm:size-16">
              <Image src={image.src} alt={image.name} title={image.name} width={64} height={64} className="size-full object-contain p-1" />
            </li>
          ))}
          {order.moreItems > 0 && (
            <li className="grid size-14 place-items-center rounded-xl bg-carbon text-xs font-bold text-white ring-3 ring-white sm:size-16">+{fa(order.moreItems)}</li>
          )}
        </ul>
        <div className="text-end">
          <p className="text-[0.7rem] text-muted-foreground">{fa(order.itemsCount)} کالا</p>
          <p className="text-sm font-extrabold whitespace-nowrap heading">{toman(order.total)}</p>
        </div>
      </div>

      {payable && (
        <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fff4df] px-3 py-2 text-xs text-[#8a5300]">
          <span>{order.status === "FAILED" ? "پرداخت ناموفق بود. می‌توانید دوباره پرداخت کنید." : "این سفارش هنوز پرداخت نشده است."}</span>
          <Button asChild size="sm" variant="brand" className="rounded-lg">
            <Link href={orderHref("/payment", order)}>
              <CreditCard />
              پرداخت
            </Link>
          </Button>
        </div>
      )}
    </article>
  );
}
