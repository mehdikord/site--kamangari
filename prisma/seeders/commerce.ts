import { db } from "@/server/db";

const SHIPPING = [
  { code: "post", name: "پست پیشتاز", eta: "۲ تا ۴ روز کاری", cost: 120_000, freeEligible: true },
  { code: "express", name: "تیپاکس", eta: "۱ تا ۲ روز کاری", cost: 220_000, freeEligible: false },
  { code: "courier", name: "پیک تهران", eta: "همان روز تا ساعت ۲۱", cost: 180_000, freeEligible: false, province: "تهران" },
  { code: "freight", name: "باربری (سفارش عمده)", eta: "۲ تا ۵ روز، پرداخت کرایه در مقصد", cost: 0, freeEligible: false },
];

const COUPONS = [
  { code: "KAMAN10", label: "۱۰٪ تخفیف تا سقف ۵۰۰ هزار تومان", type: "PERCENT" as const, value: 10, maxDiscount: 500_000, minSubtotal: 500_000 },
  { code: "FIRST200", label: "۲۰۰ هزار تومان تخفیف", type: "FIXED" as const, value: 200_000, minSubtotal: 2_000_000 },
  { code: "ERSAL", label: "ارسال رایگان", type: "FREE_SHIPPING" as const, value: 0, minSubtotal: 1_000_000 },
];

export async function seedCommerce() {
  for (const [index, method] of SHIPPING.entries()) {
    await db.shippingMethod.upsert({ where: { code: method.code }, create: { ...method, sortOrder: index }, update: {} });
  }
  for (const coupon of COUPONS) {
    await db.coupon.upsert({ where: { code: coupon.code }, create: coupon, update: {} });
  }
  console.log(`  • ${SHIPPING.length} shipping methods, ${COUPONS.length} coupons`);
}
