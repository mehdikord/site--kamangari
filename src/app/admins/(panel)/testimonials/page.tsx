import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, pageCount } from "@/server/list";
import { TestimonialsView, type TestimonialRow } from "./testimonials-view";

export const metadata: Metadata = { title: "نظر مشتریان" };

export default async function TestimonialsPage({ searchParams }: PageProps<"/admins/testimonials">) {
  const { page, per, q, skip, take } = listParams(await searchParams, 25);
  const where: Prisma.TestimonialWhereInput = q ? { OR: [{ authorName: { contains: q } }, { city: { contains: q } }, { body: { contains: q } }] } : {};

  const [total, rows] = await Promise.all([
    db.testimonial.count({ where }),
    db.testimonial.findMany({ where, orderBy: [{ sortOrder: "asc" }, { id: "desc" }], skip, take }),
  ]);

  const data: TestimonialRow[] = rows.map((t) => ({
    id: Number(t.id),
    authorName: t.authorName,
    city: t.city ?? "",
    rating: t.rating,
    body: t.body,
    isActive: t.isActive,
    sortOrder: t.sortOrder,
  }));

  return <TestimonialsView rows={data} page={page} pages={pageCount(total, per)} total={total} />;
}
