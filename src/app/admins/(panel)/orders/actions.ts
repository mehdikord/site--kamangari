"use server";

import { z } from "zod";
import { NEXT_STATUSES, ORDER_STATUSES } from "@/lib/admin/order-status";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { commitOrderStock, releaseOrderStock, STOCK_HELD } from "@/server/services/orders";
import { optionalText } from "@/lib/validation";

const changeSchema = z.object({
  id: idSchema,
  status: z.enum(ORDER_STATUSES),
  note: optionalText("یادداشت", 1000),
});

/**
 * Moves an order along NEXT_STATUSES. Stock follows the shared rules in services/orders:
 * taken when an unpaid order becomes paid, given back when a paid order is cancelled.
 */
export const changeOrderStatus = adminAction(changeSchema, async ({ id, status, note }, admin) => {
  const result = await db.$transaction(async (tx) => {
    // lock the row so a payment callback or another editor cannot change it meanwhile
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id} FOR UPDATE`;
    const order = await tx.order.findUnique({ where: { id }, select: { status: true, paidAt: true } });
    if (!order) throw new ActionError("سفارش پیدا نشد.");
    if (!NEXT_STATUSES[order.status].includes(status)) throw new ActionError("این تغییر وضعیت برای سفارش مجاز نیست. صفحه را تازه کنید.");

    let oversold = false;
    let stockChanged = false;
    if (status === "PAID" && (order.status === "PENDING_PAYMENT" || order.status === "FAILED")) {
      ({ oversold } = await commitOrderStock(tx, id, { strict: false }));
      stockChanged = true;
    } else if (status === "CANCELLED" && STOCK_HELD.includes(order.status)) {
      await releaseOrderStock(tx, id);
      stockChanged = true;
    }

    await tx.order.update({
      where: { id },
      data: {
        status,
        ...(status === "PAID" && !order.paidAt ? { paidAt: new Date() } : {}),
        history: { create: { status, note, adminId: admin.id } },
      },
    });
    return { oversold, stockChanged };
  });

  if (result.stockChanged) expire(TAGS.catalog, TAGS.commerce);
  return { oversold: result.oversold };
});

const metaSchema = z.object({
  id: idSchema,
  trackingCode: optionalText("کد رهگیری", 100),
  adminNote: optionalText("یادداشت داخلی", 5000),
});

export const updateOrderMeta = adminAction(metaSchema, async ({ id, trackingCode, adminNote }) => {
  await db.order.update({ where: { id }, data: { trackingCode, adminNote } });
  return null;
});
