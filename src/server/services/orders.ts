// Order placement, payment settlement and stock bookkeeping. Every amount is recomputed here from the database.
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Coupon, OrderStatus, Prisma } from "@/generated/prisma/client";
import type { ProductCard } from "@/data/types";
import { getTotals, priceLines, shippingAvailable, type CartLine, type CouponInfo, type ShippingOption } from "@/lib/pricing";
import { mobileField, optionalText, postalCodeField, requiredText } from "@/lib/validation";
import { db } from "../db";
import { ActionError } from "../errors";

type Tx = Prisma.TransactionClient;

/* ------------------------------------------------------------------ coupons */

export function couponInfo(coupon: Coupon): CouponInfo {
  return { code: coupon.code, label: coupon.label, type: coupon.type, value: coupon.value, maxDiscount: coupon.maxDiscount, minSubtotal: coupon.minSubtotal };
}

/** The coupon if it can be used right now (subtotal aside), otherwise a message for the buyer. */
export async function usableCoupon(rawCode: string, client: Tx | typeof db = db): Promise<{ coupon: Coupon } | { error: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { error: "لطفاً کد تخفیف را وارد کنید." };
  const coupon = await client.coupon.findUnique({ where: { code } });
  const now = Date.now();
  if (!coupon || !coupon.isActive) return { error: "کد تخفیف واردشده معتبر نیست." };
  if (coupon.startsAt && coupon.startsAt.getTime() > now) return { error: "زمان استفاده از این کد تخفیف هنوز نرسیده است." };
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= now) return { error: "مهلت استفاده از این کد تخفیف به پایان رسیده است." };
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return { error: "ظرفیت استفاده از این کد تخفیف تکمیل شده است." };
  return { coupon };
}

/* ------------------------------------------------------------------ placing an order */

const orderCommon = {
  note: optionalText("توضیح سفارش", 300),
  shipping: z.string().trim().min(1, "روش ارسال را انتخاب کنید.").max(50),
  coupon: z.string().trim().max(50).nullish(),
  consent: z.literal(true, "تأیید سن و پذیرش قوانین الزامی است."),
  lines: z
    .array(z.object({ id: z.number().int().positive(), option: z.string().regex(/^\d{1,18}$/), qty: z.number().int().min(1).max(9999) }))
    .min(1, "سبد خرید خالی است.")
    .max(60, "تعداد اقلام سبد بیش از حد مجاز است."),
};

/**
 * Signed-in buyers send one of their saved addresses; guests type the recipient and address in.
 * Province and city are ids from the provinces and cities tables in both cases.
 */
export const orderInputSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("saved"), addressId: z.number({ error: "نشانی تحویل را انتخاب کنید." }).int().positive("نشانی تحویل را انتخاب کنید."), ...orderCommon }),
  z.object({
    mode: z.literal("guest"),
    firstName: requiredText("نام", 100, 2),
    lastName: requiredText("نام خانوادگی", 100, 2),
    mobile: mobileField(),
    provinceId: z.number({ error: "استان را انتخاب کنید." }).int().positive("استان را انتخاب کنید."),
    cityId: z.number({ error: "شهر را انتخاب کنید." }).int().positive("شهر را انتخاب کنید."),
    address: requiredText("نشانی", 500, 10),
    postalCode: postalCodeField(),
    ...orderCommon,
  }),
]);

export type OrderInput = z.output<typeof orderInputSchema>;

interface Recipient {
  firstName: string;
  lastName: string;
  mobile: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
}

/** The recipient and address an order ships to, as text snapshots. */
async function resolveRecipient(input: OrderInput, userId: bigint | null): Promise<Recipient> {
  if (input.mode === "saved") {
    const address = userId ? await db.address.findFirst({ where: { id: BigInt(input.addressId), userId }, include: { province: true, city: true } }) : null;
    if (!address) throw new ActionError("نشانی انتخاب‌شده پیدا نشد. لطفاً دوباره انتخاب کنید.", { addressId: "نشانی تحویل را انتخاب کنید." });
    return {
      firstName: address.receiverFirstName,
      lastName: address.receiverLastName,
      mobile: address.receiverMobile,
      province: address.province.name,
      city: address.city.name,
      address: address.address,
      postalCode: address.postalCode,
    };
  }
  const city = await db.city.findUnique({ where: { id: BigInt(input.cityId) }, include: { province: true } });
  if (!city || city.provinceId !== BigInt(input.provinceId)) throw new ActionError("شهر انتخاب‌شده در این استان نیست.", { cityId: "شهر را دوباره انتخاب کنید." });
  return { firstName: input.firstName, lastName: input.lastName, mobile: input.mobile, province: city.province.name, city: city.name, address: input.address, postalCode: input.postalCode };
}

/** Live product data for the cart lines, straight from the database (not the page cache). */
async function loadLineProducts(lines: CartLine[]) {
  const ids = [...new Set(lines.map((l) => BigInt(l.id)))];
  const rows = await db.product.findMany({
    where: { id: { in: ids }, status: "PUBLISHED", category: { isActive: true }, OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }] },
    include: {
      category: { select: { slug: true } },
      options: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
      images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1, include: { media: { select: { path: true } } } },
    },
  });
  const map = new Map<number, ProductCard & { imagePath: string | null }>();
  for (const p of rows) {
    if (!p.options.length) continue;
    map.set(Number(p.id), {
      id: Number(p.id),
      slug: p.slug,
      name: p.name,
      category: p.category.slug,
      type: "",
      brand: "",
      attrs: {},
      images: [],
      imagePath: p.images[0]?.media.path ?? null,
      optionLabel: p.optionLabel ?? undefined,
      options: p.options.map((o) => ({ id: String(o.id), label: o.label, price: o.price, was: o.comparePrice && o.comparePrice > o.price ? o.comparePrice : undefined })),
      stock: p.stock,
      sold: p.soldCount,
      added: 0,
      rating: 0,
      reviewsCount: 0,
      flash: false,
      bulk: p.bulkMin && p.bulkPercent ? { min: p.bulkMin, percent: p.bulkPercent } : null,
      summary: "",
    });
  }
  return map;
}

function newCode() {
  return `KM-${randomInt(10_000_000, 100_000_000)}`;
}

/**
 * Validates the cart against current prices and stock, then saves an order awaiting payment.
 * Stock is only taken when the payment settles, so abandoned orders never hold it.
 */
export async function placeOrder(input: OrderInput, ctx: { ip: string; userId: bigint | null; shipping: ShippingOption[]; freeShippingFrom: number }) {
  const recipient = await resolveRecipient(input, ctx.userId);

  // merge duplicate lines a tampered client might send
  const merged = new Map<string, CartLine>();
  for (const line of input.lines) {
    const key = `${line.id}:${line.option}`;
    const prev = merged.get(key);
    merged.set(key, { ...line, qty: (prev?.qty ?? 0) + line.qty });
  }
  const cart = [...merged.values()];
  const products = await loadLineProducts(cart);

  const missing = cart.filter((l) => !products.get(l.id)?.options.some((o) => o.id === l.option));
  if (missing.length) throw new ActionError("برخی کالاهای سبد دیگر فروخته نمی‌شوند. سبد خرید را بررسی کنید.", { lines: "changed" });

  const wanted = new Map<number, number>();
  for (const line of cart) wanted.set(line.id, (wanted.get(line.id) ?? 0) + line.qty);
  for (const [id, qty] of wanted) {
    const product = products.get(id)!;
    if (qty > product.stock) {
      throw new ActionError(product.stock ? `از «${product.name}» تنها ${product.stock.toLocaleString("fa-IR")} عدد موجود است.` : `«${product.name}» ناموجود شده است.`, { lines: "changed" });
    }
  }

  const method = ctx.shipping.find((m) => m.code === input.shipping);
  if (!method || !shippingAvailable(method, recipient.province)) throw new ActionError("روش ارسال انتخاب‌شده برای این نشانی در دسترس نیست.", { shipping: "روش ارسال دیگری انتخاب کنید." });

  let coupon: Coupon | null = null;
  if (input.coupon) {
    const found = await usableCoupon(input.coupon);
    if ("error" in found) throw new ActionError(found.error, { coupon: found.error });
    coupon = found.coupon;
  }

  const lines = priceLines(cart, products);
  const totals = getTotals(lines, coupon ? couponInfo(coupon) : null, method, ctx.freeShippingFrom);
  if (coupon && !totals.coupon) throw new ActionError(`حداقل خرید برای این کد تخفیف ${coupon.minSubtotal.toLocaleString("fa-IR")} تومان است.`, { coupon: "شرط حداقل خرید برقرار نیست." });

  const shippingRow = await db.shippingMethod.findUnique({ where: { code: method.code }, select: { id: true } });
  const accessToken = randomBytes(32).toString("hex");

  for (let attempt = 0; ; attempt++) {
    try {
      const order = await db.order.create({
        data: {
          code: newCode(),
          accessToken,
          status: "PENDING_PAYMENT",
          userId: ctx.userId,
          shippingMethodId: shippingRow?.id ?? null,
          couponId: coupon?.id ?? null,
          ...recipient,
          customerNote: input.note,
          shippingName: method.name,
          couponCode: totals.coupon ? coupon!.code : null,
          itemsCount: totals.count,
          listTotal: BigInt(totals.list),
          productSaving: BigInt(totals.productSaving),
          bulkSaving: BigInt(totals.bulkSaving),
          subtotal: BigInt(totals.subtotal),
          couponSaving: BigInt(totals.couponSaving),
          shippingCost: BigInt(totals.shipping),
          total: BigInt(totals.total),
          ipAddress: ctx.ip,
          items: {
            create: lines.map((line) => ({
              productId: BigInt(line.id),
              productOptionId: BigInt(line.option),
              productName: line.product.name,
              productSlug: line.product.slug,
              optionLabel: line.product.options.length > 1 ? line.selected.label : "",
              imagePath: products.get(line.id)?.imagePath ?? null,
              unitPrice: line.selected.price,
              quantity: line.qty,
              bulkApplied: line.bulkApplied,
              total: BigInt(line.total),
            })),
          },
          history: { create: { status: "PENDING_PAYMENT", note: "ثبت سفارش توسط خریدار" } },
        },
        select: { code: true, accessToken: true, total: true, createdAt: true },
      });
      return { code: order.code, key: order.accessToken, total: Number(order.total), createdAt: order.createdAt.getTime() };
    } catch (error) {
      // a colliding order code: try another one
      if (attempt < 4 && error instanceof Error && "code" in error && error.code === "P2002") continue;
      throw error;
    }
  }
}

/* ------------------------------------------------------------------ access */

const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** The order if the code and its secret key match; otherwise null (same answer for both mistakes). */
export async function findBuyerOrder(code: string, key: string) {
  if (!/^KM-\d{8}$/.test(code) || !/^[a-f0-9]{64}$/.test(key)) return null;
  const order = await db.order.findUnique({
    where: { code },
    include: { items: { orderBy: { id: "asc" } }, history: { orderBy: { id: "asc" } } },
  });
  return order && safeEqual(order.accessToken, key) ? order : null;
}

/* ------------------------------------------------------------------ stock bookkeeping */

/**
 * Takes stock for a paid order, counts the sale and the coupon use. Call inside a transaction
 * when an order moves to PAID. With `strict`, refuses (throws) when stock ran out meanwhile.
 */
export async function commitOrderStock(tx: Tx, orderId: bigint, { strict }: { strict: boolean }) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  const perProduct = new Map<bigint, { qty: number; name: string }>();
  for (const item of order.items) {
    if (!item.productId) continue;
    const prev = perProduct.get(item.productId);
    perProduct.set(item.productId, { qty: (prev?.qty ?? 0) + item.quantity, name: item.productName });
  }
  let oversold = false;
  for (const [productId, { qty, name }] of perProduct) {
    const taken = await tx.product.updateMany({ where: { id: productId, stock: { gte: qty } }, data: { stock: { decrement: qty }, soldCount: { increment: qty } } });
    if (taken.count === 0) {
      if (strict) throw new ActionError(`موجودی «${name}» در این فاصله تمام شده است. لطفاً سبد خرید را به‌روز کنید.`);
      oversold = true;
      await tx.product.updateMany({ where: { id: productId }, data: { stock: 0, soldCount: { increment: qty } } });
    }
  }
  if (order.couponId) {
    const counted = await tx.$executeRaw`UPDATE coupons SET used_count = used_count + 1, updated_at = NOW() WHERE id = ${order.couponId} AND (usage_limit IS NULL OR used_count < usage_limit)`;
    if (!counted && strict) throw new ActionError("ظرفیت کد تخفیف این سفارش در این فاصله تکمیل شده است. لطفاً سفارش را دوباره ثبت کنید.");
    if (!counted) await tx.$executeRaw`UPDATE coupons SET used_count = used_count + 1, updated_at = NOW() WHERE id = ${order.couponId}`;
  }
  return { oversold };
}

/** Puts back the stock of a paid order that is being cancelled. */
export async function releaseOrderStock(tx: Tx, orderId: bigint) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  for (const item of order.items) {
    if (!item.productId) continue;
    await tx.product.updateMany({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
    await tx.$executeRaw`UPDATE products SET sold_count = GREATEST(sold_count - ${item.quantity}, 0) WHERE id = ${item.productId}`;
  }
  if (order.couponId) await tx.$executeRaw`UPDATE coupons SET used_count = GREATEST(used_count - 1, 0) WHERE id = ${order.couponId}`;
}

/** Statuses in which the order's stock has been taken. */
export const STOCK_HELD: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

/**
 * Settles a payment attempt for an order awaiting payment. Idempotent: a second success for a paid
 * order changes nothing. Returns the resulting status.
 */
export async function settlePayment(orderId: bigint, result: { success: boolean; reference?: string }) {
  return db.$transaction(async (tx) => {
    // lock the row so two callbacks cannot both settle it
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } });
    if (order.status !== "PENDING_PAYMENT" && order.status !== "FAILED") return order.status;

    if (!result.success) {
      await tx.order.update({ where: { id: orderId }, data: { status: "FAILED", history: { create: { status: "FAILED", note: "پرداخت ناموفق یا لغو در درگاه" } } } });
      return "FAILED" as const;
    }

    await commitOrderStock(tx, orderId, { strict: true });
    await tx.order.update({
      where: { id: orderId },
      data: { status: "PAID", paidAt: new Date(), paymentReference: result.reference ?? null, history: { create: { status: "PAID", note: "پرداخت موفق آنلاین" } } },
    });
    return "PAID" as const;
  });
}
