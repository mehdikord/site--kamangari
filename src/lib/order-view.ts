// What the buyer sees of an order: shared by the server pages and the client views.
import type { OrderStatusKey } from "./admin/order-status";

export interface OrderView {
  code: string;
  key: string;
  createdAt: number;
  status: OrderStatusKey;
  customer: { firstName: string; lastName: string; mobile: string; province: string; city: string; address: string; postalCode: string; note: string };
  shippingName: string;
  couponCode: string | null;
  reference: string | null;
  trackingCode: string | null;
  items: { key: string; productId: number | null; option: string; slug: string; name: string; image: string; optionLabel: string; unit: number; qty: number; total: number; bulkApplied: boolean }[];
  totals: { count: number; list: number; productSaving: number; bulkSaving: number; subtotal: number; couponSaving: number; shipping: number; saving: number; total: number };
}

/** Buyer-facing wording for each status. */
export const BUYER_STATUS: Record<OrderStatusKey, string> = {
  PENDING_PAYMENT: "در انتظار پرداخت",
  PAID: "پرداخت‌شده",
  PROCESSING: "در حال آماده‌سازی",
  SHIPPED: "ارسال‌شده",
  DELIVERED: "تحویل‌شده",
  CANCELLED: "لغوشده",
  FAILED: "پرداخت ناموفق",
};

export const orderHref = (path: "/invoice" | "/payment" | "/payment/result", order: { code: string; key: string }) =>
  `${path}?order=${encodeURIComponent(order.code)}&key=${encodeURIComponent(order.key)}`;

/** Progress steps for tracking; the index of the reached step for each status (-1: off the happy path). */
export const TRACK_STAGES = ["ثبت سفارش", "تأیید پرداخت", "آماده‌سازی و بسته‌بندی", "تحویل به شرکت حمل", "تحویل به شما"];
export const STAGE_OF: Record<OrderStatusKey, number> = { PENDING_PAYMENT: 0, FAILED: 0, PAID: 1, PROCESSING: 2, SHIPPED: 3, DELIVERED: 4, CANCELLED: -1 };
