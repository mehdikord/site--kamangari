import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, pageCount } from "@/server/list";
import { PagesView, type PageRow } from "./pages-view";

export const metadata: Metadata = { title: "صفحات" };

export default async function PagesPage({ searchParams }: PageProps<"/admins/pages">) {
  const { page, per, q, skip, take } = listParams(await searchParams, 25);
  const where: Prisma.PageWhereInput = q ? { OR: [{ title: { contains: q } }, { slug: { contains: q } }] } : {};

  const [total, pages] = await Promise.all([
    db.page.count({ where }),
    db.page.findMany({ where, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], skip, take, select: { id: true, title: true, slug: true, isActive: true, updatedAt: true } }),
  ]);

  const rows: PageRow[] = pages.map((p) => ({ id: Number(p.id), title: p.title, slug: p.slug, isActive: p.isActive, updatedAt: p.updatedAt.toISOString() }));

  return <PagesView rows={rows} page={page} pages={pageCount(total, per)} total={total} />;
}
