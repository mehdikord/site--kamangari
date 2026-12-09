"use server";

import { randomInt } from "node:crypto";
import { z } from "zod";
import { latinDigits } from "@/lib/format";
import { BUYER_STATUS, STAGE_OF } from "@/lib/order-view";
import type { CouponInfo } from "@/lib/pricing";
import { mobileField, optionalText, requiredText } from "@/lib/validation";
import { currentUser } from "./auth/user-session";
import { ActionError } from "./errors";
import { db } from "./db";
import { publicAction } from "./public-action";
import { getShippingMethods } from "./queries/storefront";
import { getSettings } from "./queries/settings";
import { couponInfo, findBuyerOrder, orderInputSchema, placeOrder as createOrder, settlePayment, usableCoupon } from "./services/orders";
import { env, isProduction } from "./env";

/*
 * Server Actions the storefront calls. Every one is rate-limited per IP, validates its input and
 * never trusts prices, stock or totals sent by the browser.
 */

/** Hidden field bots fill in; people never see it. */
const honeypot = z.string().max(200).optional();
const quietSuccess = <T,>(value: T) => value;

export const subscribeNewsletter = publicAction("newsletter", { max: 5, windowSeconds: 3600 }, z.object({ mobile: mobileField(), website: honeypot }), async ({ mobile, website }, { ip }) => {
  if (website) return quietSuccess(null);
  await db.newsletterSubscriber.upsert({ where: { mobile }, create: { mobile, ipAddress: ip }, update: { isActive: true } });
  return null;
});

export const sendInquiry = publicAction(
  "inquiry",
  { max: 5, windowSeconds: 3600 },
  z.object({
    type: z.enum(["CONTACT", "WHOLESALE"]),
    name: requiredText("نام", 100, 2),
    mobile: mobileField(),
    subject: optionalText("موضوع", 150),
    message: requiredText("توضیح", 3000, 5),
    website: honeypot,
  }),
  async ({ website, ...data }, { ip }) => {
    if (website) return quietSuccess(null);
    await db.inquiry.create({ data: { ...data, ipAddress: ip } });
    return null;
  },
);

export const submitReview = publicAction(
  "review",
  { max: 5, windowSeconds: 3600 },
  z.object({
    productId: z.number().int().positive(),
    author: requiredText("نام", 100, 2),
    rating: z.number().int().min(1, "امتیاز را انتخاب کنید.").max(5),
    body: requiredText("متن دیدگاه", 2000, 10),
    website: honeypot,
  }),
  async ({ productId, author, rating, body, website }, { ip }) => {
    if (website) return quietSuccess(null);
    const product = await db.product.findFirst({ where: { id: BigInt(productId), status: "PUBLISHED" }, select: { id: true } });
    if (!product) throw new ActionError("محصول پیدا نشد.");
    const user = await currentUser();
    // reviews wait for moderation before they are shown or counted
    await db.review.create({ data: { productId: product.id, userId: user?.id ?? null, authorName: author, rating, body, ipAddress: ip, status: "PENDING" } });
    return null;
  },
);

export const checkCoupon = publicAction("coupon", { max: 20, windowSeconds: 600 }, z.object({ code: z.string().max(50), subtotal: z.number().int().min(0) }), async ({ code, subtotal }): Promise<CouponInfo> => {
  const found = await usableCoupon(latinDigits(code));
  if ("error" in found) throw new ActionError(found.error, { code: found.error });
  if (subtotal < found.coupon.minSubtotal) {
    const message = `حداقل خرید برای استفاده از این کد ${found.coupon.minSubtotal.toLocaleString("fa-IR")} تومان است.`;
    throw new ActionError(message, { code: message });
  }
  return couponInfo(found.coupon);
});

export const placeOrder = publicAction("order", { max: 10, windowSeconds: 900 }, orderInputSchema, async (input, { ip }) => {
  const [shipping, settings, user] = await Promise.all([getShippingMethods(), getSettings(), currentUser()]);
  return createOrder(input, { ip, userId: user?.id ?? null, shipping, freeShippingFrom: settings.commerce.freeShippingFrom });
});

/**
 * Stand-in for a bank gateway until one is connected: settles the payment on the server.
 * Disabled in production unless PAYMENT_SIMULATOR=true is set deliberately.
 */
export const simulatePayment = publicAction(
  "payment",
  { max: 20, windowSeconds: 900 },
  z.object({ order: z.string().max(20), key: z.string().max(64), success: z.boolean() }),
  async ({ order: code, key, success }) => {
    if (isProduction && !env().PAYMENT_SIMULATOR) throw new ActionError("درگاه پرداخت هنوز راه‌اندازی نشده است. لطفاً با پشتیبانی تماس بگیرید.");
    const order = await findBuyerOrder(code, key);
    if (!order) throw new ActionError("سفارش پیدا نشد.");
    const reference = success ? String(randomInt(1_000_000_000, 10_000_000_000)) : undefined;
    return settlePayment(order.id, { success, reference });
  },
);

export const trackOrder = publicAction("track", { max: 10, windowSeconds: 600 }, z.object({ code: z.string().max(20), mobile: mobileField() }), async ({ code, mobile }) => {
  const normalized = latinDigits(code).trim().toUpperCase();
  const order = /^KM-\d{8}$/.test(normalized)
    ? await db.order.findUnique({ where: { code: normalized }, include: { history: { orderBy: { id: "asc" } } } })
    : null;
  // one message for a wrong code and a wrong mobile, so neither can be probed
  if (!order || order.mobile !== mobile) throw new ActionError("سفارشی با این شماره و موبایل پیدا نشد.");
  return {
    code: order.code,
    status: order.status,
    label: BUYER_STATUS[order.status],
    stage: STAGE_OF[order.status],
    createdAt: order.createdAt.getTime(),
    shippingName: order.shippingName,
    trackingCode: order.trackingCode,
    history: order.history.map((h) => ({ status: h.status, label: BUYER_STATUS[h.status], at: h.createdAt.getTime() })),
  };
});
