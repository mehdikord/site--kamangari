// Order status labels and tones for the panel. Shared by server and client.

export const ORDER_STATUSES = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "FAILED"] as const;
export type OrderStatusKey = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS: Record<OrderStatusKey, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" | "brand" }> = {
  PENDING_PAYMENT: { label: "در انتظار پرداخت", tone: "neutral" },
  PAID: { label: "پرداخت‌شده، آماده‌ی پردازش", tone: "brand" },
  PROCESSING: { label: "در حال آماده‌سازی", tone: "info" },
  SHIPPED: { label: "ارسال‌شده", tone: "warning" },
  DELIVERED: { label: "تحویل‌شده", tone: "success" },
  CANCELLED: { label: "لغوشده", tone: "danger" },
  FAILED: { label: "پرداخت ناموفق", tone: "danger" },
};

/** Statuses that count as revenue. */
export const REVENUE_STATUSES: OrderStatusKey[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

/** Moves an editor may make from each status. */
export const NEXT_STATUSES: Record<OrderStatusKey, OrderStatusKey[]> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "SHIPPED", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "PROCESSING"],
  DELIVERED: [],
  CANCELLED: [],
  FAILED: ["PENDING_PAYMENT"],
};
