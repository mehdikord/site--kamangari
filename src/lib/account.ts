// Customer-account view models, shared by the server queries and the /users pages.
import type { OrderStatusKey } from "./admin/order-status";

export interface SessionInfo {
  mobile: string;
  firstName: string | null;
  lastName: string | null;
}

export interface LocationCity {
  id: number;
  name: string;
}

export interface LocationProvince {
  id: number;
  name: string;
  cities: LocationCity[];
}

export interface AddressView {
  id: number;
  title: string;
  provinceId: number;
  province: string;
  cityId: number;
  city: string;
  address: string;
  postalCode: string;
  receiverFirstName: string;
  receiverLastName: string;
  receiverMobile: string;
  isDefault: boolean;
}

export interface ProfileView {
  mobile: string;
  firstName: string;
  lastName: string;
  email: string;
  nationalCode: string;
  /** ISO date, or "" */
  birthDate: string;
  createdAt: number;
}

export interface OrderSummary {
  code: string;
  key: string;
  status: OrderStatusKey;
  createdAt: number;
  paidAt: number | null;
  total: number;
  itemsCount: number;
  shippingName: string;
  trackingCode: string | null;
  reference: string | null;
  images: { src: string; name: string }[];
  moreItems: number;
}

export interface ReviewView {
  id: number;
  rating: number;
  body: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reply: string | null;
  createdAt: number;
  product: { name: string; slug: string; image: string } | null;
}

export interface AwaitingReview {
  productId: number;
  name: string;
  slug: string;
  image: string;
  boughtAt: number;
}

export interface DeviceSession {
  id: number;
  current: boolean;
  device: string;
  browser: string;
  ip: string;
  lastActivityAt: number;
  createdAt: number;
}

/** "مهدی کرد", or the fallback when no name is on file. */
export const fullName = (user: { firstName?: string | null; lastName?: string | null }, fallback = "کاربر کمانگری") =>
  [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || fallback;

/** Order statuses grouped the way buyers think about them. */
export const ORDER_GROUPS = {
  current: ["PAID", "PROCESSING", "SHIPPED"],
  unpaid: ["PENDING_PAYMENT", "FAILED"],
  delivered: ["DELIVERED"],
  cancelled: ["CANCELLED"],
} satisfies Record<string, OrderStatusKey[]>;

export type OrderGroup = keyof typeof ORDER_GROUPS;

/** Colour pair for each status chip: background, text. */
export const STATUS_TONE: Record<OrderStatusKey, string> = {
  PENDING_PAYMENT: "bg-[#fff4df] text-[#8a5300]",
  FAILED: "bg-[#fdecea] text-danger",
  PAID: "bg-[#eef1ff] text-[#3446b0]",
  PROCESSING: "bg-[#eef1ff] text-[#3446b0]",
  SHIPPED: "bg-accent text-brand",
  DELIVERED: "bg-[#e3f4f2] text-success",
  CANCELLED: "bg-secondary text-muted-foreground",
};
