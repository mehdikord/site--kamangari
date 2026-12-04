import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { ORDER_STATUSES } from "@/lib/admin/order-status";
import { digitsOnly, normalizeMobile } from "@/lib/format";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { OrdersView, type OrderRow } from "./orders-view";

export const metadata: Metadata = { title: "سفارش‌ها" };

const SORTS = {
  newest: { id: "desc" },
  oldest: { id: "asc" },
  total: { total: "desc" },
} as const satisfies Record<string, Prisma.OrderOrderByWithRelationInput>;

function searchWhere(q: string): Prisma.OrderWhereInput | undefined {
  if (!q) return undefined;
  const or: Prisma.OrderWhereInput[] = [{ code: { contains: q.toUpperCase() } }, { firstName: { contains: q } }, { lastName: { contains: q } }, { trackingCode: { contains: q } }];
  const mobile = normalizeMobile(q);
  const digits = digitsOnly(q);
  if (mobile) or.push({ mobile });
  else if (digits.length >= 4) or.push({ mobile: { contains: digits } }, { code: { contains: digits } });
  const [first, ...rest] = q.split(/\s+/);
  if (rest.length) or.push({ AND: [{ firstName: { contains: first } }, { lastName: { contains: rest.join(" ") } }] });
  return { OR: or };
}

export default async function OrdersPage({ searchParams }: PageProps<"/admins/orders">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 25);
  const status = oneOf(param(params, "status"), ORDER_STATUSES);
  const sort = oneOf(param(params, "sort"), Object.keys(SORTS) as (keyof typeof SORTS)[]) ?? "newest";

  const where: Prisma.OrderWhereInput = { ...searchWhere(q), ...(status && { status }) };

  const [total, orders, counts] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: SORTS[sort],
      skip,
      take,
      select: { id: true, code: true, status: true, firstName: true, lastName: true, mobile: true, city: true, province: true, itemsCount: true, total: true, shippingName: true, createdAt: true },
    }),
    db.order.groupBy({ by: ["status"], _count: true }),
  ]);

  const rows: OrderRow[] = orders.map((o) => ({
    id: Number(o.id),
    code: o.code,
    status: o.status,
    customer: `${o.firstName} ${o.lastName}`.trim(),
    mobile: o.mobile,
    place: [o.province, o.city].filter(Boolean).join("، "),
    items: o.itemsCount,
    total: Number(o.total),
    shipping: o.shippingName,
    createdAt: o.createdAt.getTime(),
  }));

  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count]));
  const all = counts.reduce((sum, c) => sum + c._count, 0);

  return <OrdersView rows={rows} page={page} pages={pageCount(total, per)} total={total} statusCounts={statusCounts} all={all} />;
}
