"use server";

import { z } from "zod";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";
import { latinDigits } from "@/lib/format";
import { optionalDate, optionalWholeNumber, requiredText, wholeNumber } from "@/lib/validation";

const schema = z
  .object({
    id: idSchema.optional(),
    code: z
      .string({ error: "کد را وارد کنید." })
      .transform((v) => latinDigits(v).trim().toUpperCase())
      .pipe(
        z
          .string()
          .min(3, "کد باید دست‌کم ۳ نویسه باشد.")
          .max(30, "کد حداکثر ۳۰ نویسه است.")
          .regex(/^[A-Z0-9_-]+$/, "کد فقط می‌تواند حروف انگلیسی، عدد، خط تیره و زیرخط داشته باشد."),
      ),
    label: requiredText("عنوان", 255),
    type: z.enum(["PERCENT", "FIXED", "FREE_SHIPPING"], { error: "نوع تخفیف را انتخاب کنید." }),
    value: wholeNumber("مقدار تخفیف", { max: 1_000_000_000 }),
    maxDiscount: optionalWholeNumber("سقف تخفیف", { min: 1, max: 1_000_000_000 }),
    minSubtotal: wholeNumber("حداقل مبلغ سبد", { max: 4_000_000_000 }),
    usageLimit: optionalWholeNumber("سقف استفاده", { min: 1, max: 10_000_000 }),
    startsAt: optionalDate("زمان شروع"),
    expiresAt: optionalDate("زمان پایان"),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "PERCENT" && (data.value < 1 || data.value > 100)) ctx.addIssue({ code: "custom", path: ["value"], message: "درصد تخفیف باید بین ۱ تا ۱۰۰ باشد." });
    if (data.type === "FIXED" && data.value < 1) ctx.addIssue({ code: "custom", path: ["value"], message: "مبلغ تخفیف را وارد کنید." });
    if (data.startsAt && data.expiresAt && data.expiresAt <= data.startsAt) ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "زمان پایان باید بعد از زمان شروع باشد." });
  })
  .transform((data) => ({
    ...data,
    // fields that mean nothing for a type are cleared, so the checkout never misreads them
    value: data.type === "FREE_SHIPPING" ? 0 : data.value,
    maxDiscount: data.type === "PERCENT" ? data.maxDiscount : null,
  }));

export const saveCoupon = adminAction(schema, async ({ id, ...data }) => {
  const coupon = id ? await db.coupon.update({ where: { id }, data }) : await db.coupon.create({ data });
  expire(TAGS.commerce);
  return Number(coupon.id);
});

export const deleteCoupon = adminAction(z.object({ id: idSchema }), async ({ id }) => {
  const orders = await db.order.count({ where: { couponId: id } });
  if (orders) throw new ActionError("این کد در سفارش‌ها استفاده شده و برای حفظ سابقه قابل حذف نیست. می‌توانید آن را غیرفعال کنید.");
  await db.coupon.delete({ where: { id } });
  expire(TAGS.commerce);
  return null;
});

export const toggleCoupon = adminAction(z.object({ id: idSchema, isActive: z.boolean() }), async ({ id, isActive }) => {
  await db.coupon.update({ where: { id }, data: { isActive } });
  expire(TAGS.commerce);
  return null;
});
