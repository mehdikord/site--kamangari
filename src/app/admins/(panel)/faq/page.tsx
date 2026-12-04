import type { Metadata } from "next";
import { db } from "@/server/db";
import { param } from "@/server/list";
import { FaqView, type FaqGroupRow, type FaqRow } from "./faq-view";

export const metadata: Metadata = { title: "سوالات متداول" };

export default async function FaqPage({ searchParams }: PageProps<"/admins/faq">) {
  const params = await searchParams;
  const groups = await db.faqCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { _count: { select: { faqs: true } } },
  });

  const requested = param(params, "group");
  const active = groups.find((g) => String(g.id) === requested) ?? groups[0];

  const [faqs, homeCount] = await Promise.all([
    active ? db.faq.findMany({ where: { faqCategoryId: active.id }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }) : [],
    db.faq.count({ where: { showOnHome: true, isActive: true, category: { isActive: true } } }),
  ]);

  const groupRows: FaqGroupRow[] = groups.map((g) => ({ id: Number(g.id), title: g.title, slug: g.slug, isActive: g.isActive, count: g._count.faqs }));
  const faqRows: FaqRow[] = faqs.map((f) => ({
    id: Number(f.id),
    groupId: Number(f.faqCategoryId),
    question: f.question,
    answer: f.answer,
    showOnHome: f.showOnHome,
    isActive: f.isActive,
  }));

  return <FaqView groups={groupRows} activeGroupId={active ? Number(active.id) : null} faqs={faqRows} homeCount={homeCount} />;
}
