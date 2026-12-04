// Cart arithmetic shared by the browser (to show totals) and the server (which recomputes them before an order is saved).
import type { ProductCard, ProductOption } from "@/data/types";

export interface CartLine {
  id: number;
  option: string;
  qty: number;
}

export interface PricedLine extends CartLine {
  key: string;
  product: ProductCard;
  selected: ProductOption;
  bulkApplied: boolean;
  /** What the line costs after product and wholesale discounts. */
  total: number;
}

/** A coupon as the server validated it. Totals only use it when the subtotal still qualifies. */
export interface CouponInfo {
  code: string;
  label: string;
  type: "PERCENT" | "FIXED" | "FREE_SHIPPING";
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
}

export interface ShippingOption {
  code: string;
  name: string;
  eta: string;
  cost: number;
  freeEligible: boolean;
  /** Offered only in this province, when set. */
  province: string | null;
}

type ProductLookup = { get(id: number): ProductCard | undefined };

export const bulkTotal = (unit: number, qty: number, percent: number) => Math.round((unit * qty * (1 - percent / 100)) / 1000) * 1000;

export function priceLines(cart: CartLine[], products: ProductLookup): PricedLine[] {
  return cart.flatMap((line) => {
    const product = products.get(line.id);
    const selected = product?.options.find((o) => o.id === line.option);
    if (!product || !selected) return [];
    const bulkApplied = !!product.bulk && line.qty >= product.bulk.min;
    const total = bulkApplied ? bulkTotal(selected.price, line.qty, product.bulk!.percent) : selected.price * line.qty;
    return [{ ...line, key: `${line.id}:${line.option}`, product, selected, bulkApplied, total }];
  });
}

export function couponSaving(coupon: CouponInfo, subtotal: number) {
  if (coupon.type === "PERCENT") return Math.min(Math.round((subtotal * coupon.value) / 100_000) * 1000, coupon.maxDiscount ?? Infinity, subtotal);
  if (coupon.type === "FIXED") return Math.min(coupon.value, subtotal);
  return 0;
}

export function shippingAvailable(method: ShippingOption, province: string) {
  return !method.province || method.province === province;
}

export function getTotals(lines: PricedLine[], couponInfo: CouponInfo | null, method: ShippingOption | undefined, freeShippingFrom: number) {
  let count = 0;
  let list = 0;
  let selling = 0;
  let subtotal = 0;
  for (const line of lines) {
    count += line.qty;
    list += (line.selected.was ?? line.selected.price) * line.qty;
    selling += line.selected.price * line.qty;
    subtotal += line.total;
  }

  const coupon = couponInfo && subtotal >= couponInfo.minSubtotal ? couponInfo : null;
  const saving = coupon ? couponSaving(coupon, subtotal) : 0;

  let shipping = method?.cost ?? 0;
  if (method && (coupon?.type === "FREE_SHIPPING" || (method.freeEligible && freeShippingFrom > 0 && subtotal >= freeShippingFrom))) shipping = 0;

  return {
    count,
    list,
    productSaving: list - selling,
    bulkSaving: selling - subtotal,
    subtotal,
    coupon,
    couponSaving: saving,
    shipping,
    saving: list - subtotal + saving,
    total: subtotal - saving + shipping,
  };
}

export type Totals = ReturnType<typeof getTotals>;
