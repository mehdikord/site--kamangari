import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { CouponsView, type CouponRow, type CouponState } from "./coupons-view";

export const metadata: Metadata = { title: "کدهای تخفیف" };

const STATES = ["active", "scheduled", "expired", "exhausted", "inactive"] as const;

function stateWhere(state: CouponState, now: Date): Prisma.CouponWhereInput {
  const exhausted: Prisma.CouponWhereInput = { usageLimit: { not: null }, usedCount: { gte: db.coupon.fields.usageLimit } };
  switch (state) {
    case "inactive":
      return { isActive: false };
    case "expired":
      return { isActive: true, expiresAt: { lte: now } };
    case "exhausted":
      return { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], ...exhausted };
    case "scheduled":
      return { isActive: true, startsAt: { gt: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }], NOT: exhausted };
    case "active":
      return {
        isActive: true,
        AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }],
        NOT: exhausted,
      };
  }
}

function stateOf(c: { isActive: boolean; startsAt: Date | null; expiresAt: Date | null; usageLimit: number | null; usedCount: number }, now: Date): CouponState {
  if (!c.isActive) return "inactive";
  if (c.expiresAt && c.expiresAt <= now) return "expired";
  if (c.usageLimit !== null && c.usedCount >= c.usageLimit) return "exhausted";
  if (c.startsAt && c.startsAt > now) return "scheduled";
  return "active";
}

export default async function CouponsPage({ searchParams }: PageProps<"/admins/coupons">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 25);
  const state = oneOf(param(params, "state"), STATES);
  const now = new Date();

  const search: Prisma.CouponWhereInput = q ? { OR: [{ code: { contains: q } }, { label: { contains: q } }] } : {};
  const where: Prisma.CouponWhereInput = state ? { AND: [search, stateWhere(state, now)] } : search;

  const [total, coupons, ...counts] = await Promise.all([
    db.coupon.count({ where }),
    db.coupon.findMany({ where, orderBy: { id: "desc" }, skip, take }),
    db.coupon.count({ where: search }),
    ...STATES.map((s) => db.coupon.count({ where: { AND: [search, stateWhere(s, now)] } })),
  ]);

  const rows: CouponRow[] = coupons.map((c) => ({
    id: Number(c.id),
    code: c.code,
    label: c.label,
    type: c.type,
    value: c.value,
    maxDiscount: c.maxDiscount,
    minSubtotal: c.minSubtotal,
    usageLimit: c.usageLimit,
    usedCount: c.usedCount,
    startsAt: c.startsAt?.toISOString() ?? null,
    expiresAt: c.expiresAt?.toISOString() ?? null,
    isActive: c.isActive,
    state: stateOf(c, now),
  }));

  const tabCounts = Object.fromEntries(STATES.map((s, i) => [s, counts[i + 1]])) as Record<CouponState, number>;

  return <CouponsView rows={rows} page={page} pages={pageCount(total, per)} total={total} counts={{ all: counts[0], ...tabCounts }} />;
}
