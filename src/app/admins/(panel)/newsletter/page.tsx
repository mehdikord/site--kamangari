import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { digitsOnly } from "@/lib/format";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { NewsletterView, type SubscriberRow } from "./newsletter-view";

export const metadata: Metadata = { title: "خبرنامه" };

const STATES = ["active", "inactive"] as const;

export default async function NewsletterPage({ searchParams }: PageProps<"/admins/newsletter">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 50);
  const state = oneOf(param(params, "state"), STATES);
  const digits = digitsOnly(q);

  const where: Prisma.NewsletterSubscriberWhereInput = {
    ...(q && { mobile: { contains: digits || q } }),
    ...(state && { isActive: state === "active" }),
  };

  const [total, items, active, all] = await Promise.all([
    db.newsletterSubscriber.count({ where }),
    db.newsletterSubscriber.findMany({ where, orderBy: { id: "desc" }, skip, take }),
    db.newsletterSubscriber.count({ where: { isActive: true } }),
    db.newsletterSubscriber.count(),
  ]);

  const rows: SubscriberRow[] = items.map((s) => ({ id: Number(s.id), mobile: s.mobile, isActive: s.isActive, createdAt: s.createdAt.getTime() }));

  return <NewsletterView rows={rows} page={page} pages={pageCount(total, per)} total={total} active={active} all={all} />;
}
