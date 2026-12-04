import type { Metadata } from "next";
import { db } from "@/server/db";
import { getSettings } from "@/server/queries/settings";
import { ShippingView, type ShippingRow } from "./shipping-view";

export const metadata: Metadata = { title: "روش‌های ارسال" };

export default async function ShippingPage() {
  const [methods, settings] = await Promise.all([
    db.shippingMethod.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], include: { _count: { select: { orders: true } } } }),
    getSettings(),
  ]);

  const rows: ShippingRow[] = methods.map((m) => ({
    id: Number(m.id),
    code: m.code,
    name: m.name,
    eta: m.eta,
    cost: m.cost,
    freeEligible: m.freeEligible,
    province: m.province ?? "",
    isActive: m.isActive,
    sortOrder: m.sortOrder,
    orders: m._count.orders,
  }));

  return <ShippingView rows={rows} freeThreshold={settings.commerce.freeShippingFrom} />;
}
