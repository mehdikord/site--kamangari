"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { digitsOnly } from "@/lib/format";
import { isNationalCode, mobileField, optionalText, postalCodeField, requiredText } from "@/lib/validation";
import type { AddressView, SessionInfo } from "@/lib/account";
import { consumeOtp, issueOtp, OTP_LENGTH } from "./auth/otp";
import { createUserSession, destroyUserSession } from "./auth/user-session";
import { db } from "./db";
import { ActionError } from "./errors";
import { publicAction } from "./public-action";
import { toAddressView } from "./queries/account";
import { userAction } from "./user-action";

/*
 * Customer account actions: OTP sign-in, profile, addresses, favorites and devices.
 * Everything but sign-in requires a customer session (see userAction).
 */

const MAX_ADDRESSES = 20;
const id = z.number().int().positive();

/* ------------------------------------------------------------------ sign-in */

export const requestOtp = publicAction("otp-send", { max: 8, windowSeconds: 600 }, z.object({ mobile: mobileField() }), async ({ mobile }, { ip }) => {
  const sent = await issueOtp(mobile, ip);
  return { mobile, ...sent };
});

export const verifyOtp = publicAction(
  "otp-verify",
  { max: 25, windowSeconds: 600 },
  z.object({
    mobile: mobileField(),
    code: z
      .string()
      .transform(digitsOnly)
      .refine((value) => value.length === OTP_LENGTH, "کد تأیید را کامل وارد کنید."),
  }),
  async ({ mobile, code }, { ip }) => {
    await consumeOtp(mobile, code);

    const existing = await db.user.findUnique({ where: { mobile } });
    if (existing && !existing.isActive) throw new ActionError("حساب کاربری شما غیرفعال شده است. لطفاً با پشتیبانی تماس بگیرید.");
    const user = existing
      ? await db.user.update({ where: { id: existing.id }, data: { lastLoginAt: new Date(), lastLoginIp: ip } })
      : await db.user.create({ data: { mobile, lastLoginAt: new Date(), lastLoginIp: ip } });

    // the code proved this mobile: guest orders placed with it now belong to the account
    await db.order.updateMany({ where: { userId: null, mobile }, data: { userId: user.id } });
    await createUserSession(user.id);

    const session: SessionInfo = { mobile: user.mobile, firstName: user.firstName, lastName: user.lastName };
    return { user: session, isNew: !existing, needsName: !user.firstName || !user.lastName };
  },
);

export async function logoutUser() {
  await destroyUserSession();
  return { ok: true as const };
}

/* ------------------------------------------------------------------ profile */

const nameField = (label: string) => requiredText(label, 100, 2).regex(/^[\p{L}\s‌'-]+$/u, `${label} فقط می‌تواند حروف داشته باشد.`);

export const saveName = userAction(z.object({ firstName: nameField("نام"), lastName: nameField("نام خانوادگی") }), async (input, user) => {
  await db.user.update({ where: { id: user.id }, data: input });
  return { mobile: user.mobile, ...input } satisfies SessionInfo;
});

export const updateProfile = userAction(
  z.object({
    firstName: nameField("نام"),
    lastName: nameField("نام خانوادگی"),
    email: optionalText("ایمیل", 191).refine((value) => !value || z.email().safeParse(value).success, "نشانی ایمیل معتبر نیست."),
    nationalCode: z
      .string()
      .transform(digitsOnly)
      .refine((value) => !value || isNationalCode(value), "کد ملی معتبر نیست.")
      .transform((value) => value || null),
    birthDate: z
      .string()
      .nullish()
      .transform((value, ctx) => {
        if (!value) return null;
        const date = new Date(value);
        const age = (Date.now() - date.getTime()) / (365.25 * 86_400_000);
        if (Number.isNaN(date.getTime()) || age < 0 || age > 120) {
          ctx.addIssue({ code: "custom", message: "تاریخ تولد معتبر نیست." });
          return z.NEVER;
        }
        return date;
      }),
  }),
  async (input, user) => {
    await db.user.update({ where: { id: user.id }, data: input });
    refresh();
    return { mobile: user.mobile, firstName: input.firstName, lastName: input.lastName } satisfies SessionInfo;
  },
);

/* ------------------------------------------------------------------ addresses */

const addressSchema = z.object({
  id: id.nullish(),
  title: optionalText("عنوان نشانی", 50),
  provinceId: z.number({ error: "استان را انتخاب کنید." }).int().positive("استان را انتخاب کنید."),
  cityId: z.number({ error: "شهر را انتخاب کنید." }).int().positive("شهر را انتخاب کنید."),
  address: requiredText("نشانی", 500, 10),
  postalCode: postalCodeField(),
  receiverFirstName: nameField("نام گیرنده"),
  receiverLastName: nameField("نام خانوادگی گیرنده"),
  receiverMobile: mobileField("موبایل گیرنده"),
  isDefault: z.boolean().default(false),
});

export type AddressInput = z.input<typeof addressSchema>;

export const saveAddress = userAction(addressSchema, async ({ id: addressId, ...input }, user): Promise<AddressView> => {
  const city = await db.city.findUnique({ where: { id: BigInt(input.cityId) }, select: { provinceId: true } });
  if (!city || city.provinceId !== BigInt(input.provinceId)) throw new ActionError("شهر انتخاب‌شده در این استان نیست.", { cityId: "شهر را دوباره انتخاب کنید." });

  const data = { ...input, provinceId: BigInt(input.provinceId), cityId: BigInt(input.cityId) };
  const saved = await db.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId: user.id } });
    if (addressId) {
      const own = await tx.address.findFirst({ where: { id: BigInt(addressId), userId: user.id }, select: { id: true, isDefault: true } });
      if (!own) throw new ActionError("نشانی پیدا نشد.");
      // the only default address stays default
      if (own.isDefault) data.isDefault = true;
    } else {
      if (count >= MAX_ADDRESSES) throw new ActionError(`حداکثر ${MAX_ADDRESSES.toLocaleString("fa-IR")} نشانی می‌توانید ذخیره کنید.`);
      if (count === 0) data.isDefault = true;
    }
    if (data.isDefault) await tx.address.updateMany({ where: { userId: user.id, isDefault: true }, data: { isDefault: false } });
    const include = { province: true, city: true } as const;
    return addressId
      ? tx.address.update({ where: { id: BigInt(addressId) }, data, include })
      : tx.address.create({ data: { ...data, userId: user.id }, include });
  });
  refresh();
  return toAddressView(saved);
});

export const deleteAddress = userAction(z.object({ id }), async ({ id: addressId }, user) => {
  await db.$transaction(async (tx) => {
    const own = await tx.address.findFirst({ where: { id: BigInt(addressId), userId: user.id } });
    if (!own) throw new ActionError("نشانی پیدا نشد.");
    await tx.address.delete({ where: { id: own.id } });
    if (own.isDefault) {
      const next = await tx.address.findFirst({ where: { userId: user.id }, orderBy: { id: "desc" } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
  refresh();
  return null;
});

export const setDefaultAddress = userAction(z.object({ id }), async ({ id: addressId }, user) => {
  await db.$transaction(async (tx) => {
    const own = await tx.address.findFirst({ where: { id: BigInt(addressId), userId: user.id }, select: { id: true } });
    if (!own) throw new ActionError("نشانی پیدا نشد.");
    await tx.address.updateMany({ where: { userId: user.id, isDefault: true }, data: { isDefault: false } });
    await tx.address.update({ where: { id: own.id }, data: { isDefault: true } });
  });
  refresh();
  return null;
});

/* ------------------------------------------------------------------ favorites */

export const setFavorite = userAction(z.object({ productId: id, on: z.boolean() }), async ({ productId, on }, user) => {
  const product = BigInt(productId);
  if (!on) {
    await db.favorite.deleteMany({ where: { userId: user.id, productId: product } });
    return null;
  }
  const exists = await db.product.count({ where: { id: product, status: "PUBLISHED" } });
  if (exists) await db.favorite.createMany({ data: [{ userId: user.id, productId: product }], skipDuplicates: true });
  return null;
});

/** Saves the wishlist a visitor built before signing in. */
export const mergeFavorites = userAction(z.object({ ids: z.array(id).max(200) }), async ({ ids }, user) => {
  if (!ids.length) return null;
  const products = await db.product.findMany({ where: { id: { in: ids.map(BigInt) }, status: "PUBLISHED" }, select: { id: true } });
  await db.favorite.createMany({ data: products.map((p) => ({ userId: user.id, productId: p.id })), skipDuplicates: true });
  return null;
});

/* ------------------------------------------------------------------ reviews */

export const deleteReview = userAction(z.object({ id }), async ({ id: reviewId }, user) => {
  // approved reviews count towards the product's rating, so only the shop removes those
  const removed = await db.review.deleteMany({ where: { id: BigInt(reviewId), userId: user.id, status: { in: ["PENDING", "REJECTED"] } } });
  if (!removed.count) throw new ActionError("این دیدگاه قابل حذف نیست.");
  refresh();
  return null;
});

/* ------------------------------------------------------------------ devices */

export const revokeDevice = userAction(z.object({ id }), async ({ id: sessionId }, user) => {
  if (BigInt(sessionId) === user.sessionId) throw new ActionError("برای خروج از همین دستگاه از دکمه‌ی خروج استفاده کنید.");
  await db.userSession.deleteMany({ where: { id: BigInt(sessionId), userId: user.id } });
  refresh();
  return null;
});

export const revokeOtherDevices = userAction(z.object({}), async (_input, user) => {
  const { count } = await db.userSession.deleteMany({ where: { userId: user.id, id: { not: user.sessionId } } });
  refresh();
  return count;
});
