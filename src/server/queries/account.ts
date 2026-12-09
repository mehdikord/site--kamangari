import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { REVENUE_STATUSES } from "@/lib/admin/order-status";
import type { AddressView, AwaitingReview, DeviceSession, LocationProvince, OrderSummary, ProfileView, ReviewView } from "@/lib/account";
import { mediaUrl } from "@/lib/media";
import type { Address, City, Prisma, Province } from "@/generated/prisma/client";
import { TAGS } from "../cache";
import { db } from "../db";
import { PLACEHOLDER_IMAGE } from "./catalog";
import { toOrderView } from "./orders";

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "fa");

/* ------------------------------------------------------------------ provinces and cities */

async function loadLocations(): Promise<LocationProvince[]> {
  const provinces = await db.province.findMany({ include: { cities: true } });
  return provinces
    .map((p) => ({ id: Number(p.id), name: p.name, cities: p.cities.map((c) => ({ id: Number(c.id), name: c.name })).sort(byName) }))
    .filter((p) => p.cities.length)
    .sort(byName);
}

export const getLocations = cache(unstable_cache(loadLocations, ["locations"], { tags: [TAGS.locations], revalidate: 86_400 }));

/* ------------------------------------------------------------------ profile */

export async function getProfile(userId: bigint): Promise<ProfileView> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  return {
    mobile: user.mobile,
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    email: user.email ?? "",
    nationalCode: user.nationalCode ?? "",
    birthDate: user.birthDate ? user.birthDate.toISOString() : "",
    createdAt: user.createdAt.getTime(),
  };
}

/** How much of the profile is filled in, 0–100. */
export function profileCompletion(profile: ProfileView, hasAddress: boolean) {
  const checks = [profile.firstName, profile.lastName, profile.email, profile.nationalCode, profile.birthDate, hasAddress];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

/* ------------------------------------------------------------------ addresses */

export function toAddressView(a: Address & { province: Province; city: City }): AddressView {
  return {
    id: Number(a.id),
    title: a.title ?? "",
    provinceId: Number(a.provinceId),
    province: a.province.name,
    cityId: Number(a.cityId),
    city: a.city.name,
    address: a.address,
    postalCode: a.postalCode,
    receiverFirstName: a.receiverFirstName,
    receiverLastName: a.receiverLastName,
    receiverMobile: a.receiverMobile,
    isDefault: a.isDefault,
  };
}

export async function getAddresses(userId: bigint): Promise<AddressView[]> {
  const rows = await db.address.findMany({ where: { userId }, include: { province: true, city: true }, orderBy: [{ isDefault: "desc" }, { id: "desc" }] });
  return rows.map(toAddressView);
}

/* ------------------------------------------------------------------ orders */

const orderListInclude = {
  items: { orderBy: { id: "asc" }, select: { productName: true, imagePath: true } },
} as const;

type OrderRow = Awaited<ReturnType<typeof db.order.findMany<{ include: typeof orderListInclude }>>>[number];

function toSummary(order: OrderRow): OrderSummary {
  return {
    code: order.code,
    key: order.accessToken,
    status: order.status,
    createdAt: order.createdAt.getTime(),
    paidAt: order.paidAt?.getTime() ?? null,
    total: Number(order.total),
    itemsCount: order.itemsCount,
    shippingName: order.shippingName,
    trackingCode: order.trackingCode,
    reference: order.paymentReference,
    images: order.items.slice(0, 4).map((i) => ({ src: i.imagePath ? mediaUrl(i.imagePath) : PLACEHOLDER_IMAGE, name: i.productName })),
    moreItems: Math.max(0, order.items.length - 4),
  };
}

export async function getOrders(userId: bigint, take = 200): Promise<OrderSummary[]> {
  const rows = await db.order.findMany({ where: { userId }, include: orderListInclude, orderBy: { id: "desc" }, take });
  return rows.map(toSummary);
}

/** One of the customer's orders with its items and status history, or null. */
export async function getOrder(userId: bigint, code: string) {
  if (!/^KM-\d{8}$/.test(code)) return null;
  const order = await db.order.findFirst({
    where: { code, userId },
    include: { items: { orderBy: { id: "asc" } }, history: { orderBy: { id: "asc" } } },
  });
  if (!order) return null;
  return {
    ...toOrderView(order),
    paidAt: order.paidAt?.getTime() ?? null,
    history: order.history.map((h) => ({ id: Number(h.id), status: h.status, note: h.note, at: h.createdAt.getTime() })),
  };
}

export type AccountOrder = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

/* ------------------------------------------------------------------ dashboard */

export async function getOverview(userId: bigint) {
  const [profile, statusCounts, spent, favorites, addresses, reviews, recent] = await Promise.all([
    getProfile(userId),
    db.order.groupBy({ by: ["status"], where: { userId }, _count: { _all: true } }),
    db.order.aggregate({ where: { userId, status: { in: REVENUE_STATUSES } }, _sum: { total: true, couponSaving: true, productSaving: true, bulkSaving: true } }),
    db.favorite.count({ where: { userId } }),
    getAddresses(userId),
    db.review.count({ where: { userId } }),
    getOrders(userId, 3),
  ]);
  const activeRow = await db.order.findFirst({
    where: { userId, status: { in: ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED"] } },
    include: orderListInclude,
    orderBy: { id: "desc" },
  });
  const count = (statuses: string[]) => statusCounts.filter((s) => statuses.includes(s.status)).reduce((sum, s) => sum + s._count._all, 0);
  const sum = spent._sum;
  return {
    profile,
    completion: profileCompletion(profile, addresses.length > 0),
    stats: {
      orders: statusCounts.reduce((total, s) => total + s._count._all, 0),
      current: count(["PAID", "PROCESSING", "SHIPPED"]),
      delivered: count(["DELIVERED"]),
      unpaid: count(["PENDING_PAYMENT", "FAILED"]),
      spent: Number(sum.total ?? 0),
      saved: Number(sum.couponSaving ?? 0) + Number(sum.productSaving ?? 0) + Number(sum.bulkSaving ?? 0),
      favorites,
      reviews,
      addresses: addresses.length,
    },
    defaultAddress: addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    active: activeRow ? toSummary(activeRow) : null,
    recent,
  };
}

/** Badge numbers for the panel navigation. */
export async function getNavCounts(userId: bigint) {
  const [current, unpaid, favorites, addresses] = await Promise.all([
    db.order.count({ where: { userId, status: { in: ["PAID", "PROCESSING", "SHIPPED"] } } }),
    db.order.count({ where: { userId, status: "PENDING_PAYMENT" } }),
    db.favorite.count({ where: { userId } }),
    db.address.count({ where: { userId } }),
  ]);
  return { current, unpaid, favorites, addresses };
}

/* ------------------------------------------------------------------ favorites */

export async function getFavoriteIds(userId: bigint) {
  const rows = await db.favorite.findMany({ where: { userId, product: { status: "PUBLISHED" } }, select: { productId: true }, orderBy: { id: "desc" }, take: 500 });
  return rows.map((r) => Number(r.productId));
}

/* ------------------------------------------------------------------ reviews */

const firstImage = {
  images: { orderBy: [{ sortOrder: "asc" as const }, { id: "asc" as const }], take: 1, include: { media: { select: { path: true } } } },
} satisfies Prisma.ProductSelect;

export async function getReviews(userId: bigint): Promise<ReviewView[]> {
  const rows = await db.review.findMany({
    where: { userId },
    orderBy: { id: "desc" },
    include: { product: { select: { name: true, slug: true, status: true, ...firstImage } } },
  });
  return rows.map((r) => ({
    id: Number(r.id),
    rating: r.rating,
    body: r.body,
    status: r.status,
    reply: r.adminReply,
    createdAt: r.createdAt.getTime(),
    product: r.product.status === "PUBLISHED" ? { name: r.product.name, slug: r.product.slug, image: r.product.images[0] ? mediaUrl(r.product.images[0].media.path) : PLACEHOLDER_IMAGE } : null,
  }));
}

/** Products from delivered orders the customer has not reviewed yet. */
export async function getAwaitingReviews(userId: bigint): Promise<AwaitingReview[]> {
  const [items, reviewed] = await Promise.all([
    db.orderItem.findMany({
      where: { order: { userId, status: "DELIVERED" }, product: { status: "PUBLISHED" } },
      orderBy: { id: "desc" },
      take: 100,
      select: { productId: true, createdAt: true, product: { select: { name: true, slug: true, ...firstImage } } },
    }),
    db.review.findMany({ where: { userId }, select: { productId: true } }),
  ]);
  const done = new Set(reviewed.map((r) => r.productId));
  const seen = new Set<bigint>();
  const out: AwaitingReview[] = [];
  for (const item of items) {
    if (!item.productId || !item.product || done.has(item.productId) || seen.has(item.productId)) continue;
    seen.add(item.productId);
    out.push({
      productId: Number(item.productId),
      name: item.product.name,
      slug: item.product.slug,
      image: item.product.images[0] ? mediaUrl(item.product.images[0].media.path) : PLACEHOLDER_IMAGE,
      boughtAt: item.createdAt.getTime(),
    });
  }
  return out;
}

/* ------------------------------------------------------------------ devices */

function describeAgent(agent: string) {
  const device = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "اندروید" : /Windows/.test(agent) ? "ویندوز" : /Mac OS X|Macintosh/.test(agent) ? "مک" : /Linux/.test(agent) ? "لینوکس" : "دستگاه ناشناس";
  const browser = /Edg\//.test(agent) ? "Edge" : /OPR\/|Opera/.test(agent) ? "Opera" : /Firefox\//.test(agent) ? "Firefox" : /Chrome\//.test(agent) ? "Chrome" : /Safari\//.test(agent) ? "Safari" : "مرورگر";
  const mobile = /Mobile|Android|iPhone/.test(agent);
  return { device, browser, mobile };
}

export async function getDeviceSessions(userId: bigint, currentId: bigint): Promise<(DeviceSession & { mobile: boolean })[]> {
  const rows = await db.userSession.findMany({ where: { userId, expiresAt: { gt: new Date() } }, orderBy: { lastActivityAt: "desc" } });
  return rows
    .map((s) => ({
      id: Number(s.id),
      current: s.id === currentId,
      ...describeAgent(s.userAgent ?? ""),
      ip: s.ipAddress ?? "",
      lastActivityAt: s.lastActivityAt.getTime(),
      createdAt: s.createdAt.getTime(),
    }))
    .sort((a, b) => Number(b.current) - Number(a.current));
}
