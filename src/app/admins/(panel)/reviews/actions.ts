"use server";

import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { expire, TAGS } from "@/server/cache";
import { db } from "@/server/db";

const STATUS = z.enum(["PENDING", "APPROVED", "REJECTED"], { error: "وضعیت معتبر نیست." });
const ids = z.array(idSchema).min(1, "موردی انتخاب نشده است.").max(200);

/** Rating and review count shown on the storefront come from approved reviews only. */
async function recomputeProducts(tx: Prisma.TransactionClient, productIds: bigint[]) {
  for (const productId of new Set(productIds)) {
    const stats = await tx.review.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
    const avg = stats._avg.rating ?? 0;
    await tx.product.update({ where: { id: productId }, data: { rating: Math.round(avg * 10) / 10, reviewsCount: stats._count._all } });
  }
}

async function productIdsOf(tx: Prisma.TransactionClient, reviewIds: bigint[]) {
  const rows = await tx.review.findMany({ where: { id: { in: reviewIds } }, select: { productId: true } });
  if (!rows.length) throw new ActionError("نظر موردنظر پیدا نشد یا پیش‌تر حذف شده است.");
  return rows.map((r) => r.productId);
}

function expireReviews() {
  expire(TAGS.reviews, TAGS.catalog);
}

export const updateReview = adminAction(
  z.object({
    id: idSchema,
    status: STATUS,
    // plain text, always rendered as text (never as HTML) on the storefront
    adminReply: z
      .string()
      .trim()
      .max(3000, "پاسخ حداکثر ۳۰۰۰ نویسه است.")
      .nullish()
      .transform((v) => v || null),
    body: z.string().trim().min(2, "متن نظر خالی است.").max(5000, "متن نظر حداکثر ۵۰۰۰ نویسه است."),
  }),
  async ({ id, status, adminReply, body }) => {
    await db.$transaction(async (tx) => {
      const review = await tx.review.update({ where: { id }, data: { status, adminReply, body } });
      await recomputeProducts(tx, [review.productId]);
    });
    expireReviews();
    return null;
  },
);

export const setReviewsStatus = adminAction(z.object({ ids, status: STATUS }), async ({ ids, status }) => {
  await db.$transaction(async (tx) => {
    const productIds = await productIdsOf(tx, ids);
    await tx.review.updateMany({ where: { id: { in: ids } }, data: { status } });
    await recomputeProducts(tx, productIds);
  });
  expireReviews();
  return null;
});

export const deleteReviews = adminAction(z.object({ ids }), async ({ ids }) => {
  await db.$transaction(async (tx) => {
    const productIds = await productIdsOf(tx, ids);
    await tx.review.deleteMany({ where: { id: { in: ids } } });
    await recomputeProducts(tx, productIds);
  });
  expireReviews();
  return null;
});
