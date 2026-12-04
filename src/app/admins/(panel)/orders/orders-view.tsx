"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReceiptText } from "lucide-react";
import { FilterSelect, FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { ORDER_STATUS, type OrderStatusKey } from "@/lib/admin/order-status";
import { fa, faDate, faText } from "@/lib/format";

export interface OrderRow {
  id: number;
  code: string;
  status: OrderStatusKey;
  customer: string;
  mobile: string;
  place: string;
  items: number;
  total: number;
  shipping: string;
  createdAt: number;
}

/** Short labels for the filter tabs; the badges use the full ones. */
const TAB_LABELS: [OrderStatusKey, string][] = [
  ["PAID", "آماده‌ی پردازش"],
  ["PROCESSING", "در حال آماده‌سازی"],
  ["SHIPPED", "ارسال‌شده"],
  ["DELIVERED", "تحویل‌شده"],
  ["PENDING_PAYMENT", "در انتظار پرداخت"],
  ["CANCELLED", "لغوشده"],
  ["FAILED", "ناموفق"],
];

export function OrdersView({ rows, page, pages, total, statusCounts, all }: { rows: OrderRow[]; page: number; pages: number; total: number; statusCounts: Partial<Record<OrderStatusKey, number>>; all: number }) {
  const router = useRouter();

  return (
    <>
      <PageHeader title="سفارش‌ها" description="پیگیری، آماده‌سازی و ارسال سفارش‌های فروشگاه." />

      <div className="mb-3">
        <FilterTabs param="status" options={[{ value: "", label: "همه", count: all }, ...TAB_LABELS.map(([value, label]) => ({ value, label, count: statusCounts[value] ?? 0 }))]} />
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar>
          <SearchBox placeholder="کد سفارش، نام، موبایل یا کد رهگیری…" className="sm:w-80" />
          <FilterSelect param="sort" label="جدیدترین" options={[{ value: "oldest", label: "قدیمی‌ترین" }, { value: "total", label: "بیشترین مبلغ" }]} className="ms-auto" />
        </Toolbar>

        {rows.length === 0 ? (
          <EmptyState icon={ReceiptText} title="سفارشی پیدا نشد" text="سفارش‌های ثبت‌شده در فروشگاه اینجا نمایش داده می‌شوند." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>سفارش</Th>
                <Th>مشتری</Th>
                <Th>اقلام</Th>
                <Th>مبلغ کل</Th>
                <Th>وضعیت</Th>
                <Th>تاریخ ثبت</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const href = `/admins/orders/${row.id}`;
                return (
                  <Tr key={row.id} className="cursor-pointer" onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) router.push(href); }}>
                    <Td>
                      <Link href={href} dir="ltr" className="font-mono text-[0.8rem] font-semibold hover:text-brand">{row.code}</Link>
                      <p className="mt-0.5 text-[0.7rem] text-muted-foreground">{row.shipping}</p>
                    </Td>
                    <Td>
                      <p className="font-semibold">{row.customer}</p>
                      <p className="mt-0.5 text-[0.7rem] text-muted-foreground"><span dir="ltr">{faText(row.mobile)}</span>{row.place && ` · ${row.place}`}</p>
                    </Td>
                    <Td>{fa(row.items)} عدد</Td>
                    <Td className="font-semibold whitespace-nowrap">{fa(row.total)} <span className="text-[0.7rem] font-normal text-muted-foreground">تومان</span></Td>
                    <Td><Badge tone={ORDER_STATUS[row.status].tone} dot>{ORDER_STATUS[row.status].label}</Badge></Td>
                    <Td className="text-xs whitespace-nowrap text-muted-foreground">{faDate(row.createdAt)}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
    </>
  );
}
