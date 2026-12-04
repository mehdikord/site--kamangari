import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { mediaUrl } from "@/lib/media";
import { ReviewsView, type ReviewRow, type ReviewStatus } from "./reviews-view";

export const metadata: Metadata = { title: "نظرات محصولات" };

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
const RATINGS = ["1", "2", "3", "4", "5"] as const;

export default async function ReviewsPage({ searchParams }: PageProps<"/admins/reviews">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 20);
  const status = oneOf(param(params, "status"), STATUSES);
  const rating = oneOf(param(params, "rating"), RATINGS);
  const product = param(params, "product");

  const base: Prisma.ReviewWhereInput = {
    ...(q && { OR: [{ authorName: { contains: q } }, { body: { contains: q } }, { product: { name: { contains: q } } }] }),
    ...(rating && { rating: Number(rating) }),
    ...(/^\d{1,18}$/.test(product) && { productId: BigInt(product) }),
  };
  const where: Prisma.ReviewWhereInput = { ...base, ...(status && { status }) };

  const [total, reviews, groups] = await Promise.all([
    db.review.count({ where }),
    db.review.findMany({
      where,
      // pending first when looking at everything: that is the moderation queue
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
      include: {
        product: { select: { id: true, name: true, slug: true, images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1, include: { media: { select: { path: true } } } } } },
      },
    }),
    db.review.groupBy({ by: ["status"], where: base, _count: true }),
  ]);

  const counts = { all: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 } as Record<ReviewStatus | "all", number>;
  for (const g of groups) {
    counts[g.status] = g._count;
    counts.all += g._count;
  }

  const rows: ReviewRow[] = reviews.map((r) => ({
    id: Number(r.id),
    authorName: r.authorName,
    city: r.city ?? "",
    rating: r.rating,
    body: r.body,
    status: r.status,
    adminReply: r.adminReply ?? "",
    createdAt: r.createdAt.getTime(),
    product: {
      id: Number(r.product.id),
      name: r.product.name,
      slug: r.product.slug,
      image: r.product.images[0] ? mediaUrl(r.product.images[0].media.path) : null,
    },
  }));

  return <ReviewsView rows={rows} page={page} pages={pageCount(total, per)} total={total} counts={counts} />;
}
