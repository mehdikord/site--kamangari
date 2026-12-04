import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, pageCount } from "@/server/list";
import { PostCategoriesView, type PostCategoryRow } from "./categories-view";

export const metadata: Metadata = { title: "دسته‌های وبلاگ" };

export default async function PostCategoriesPage({ searchParams }: PageProps<"/admins/blog/categories">) {
  const { page, per, q, skip, take } = listParams(await searchParams, 25);
  const where: Prisma.PostCategoryWhereInput = q ? { OR: [{ name: { contains: q } }, { slug: { contains: q } }] } : {};

  const [total, categories] = await Promise.all([
    db.postCategory.count({ where }),
    db.postCategory.findMany({ where, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], skip, take, include: { _count: { select: { posts: true } } } }),
  ]);

  const rows: PostCategoryRow[] = categories.map((c) => ({
    id: Number(c.id),
    name: c.name,
    slug: c.slug,
    description: c.description ?? "",
    sortOrder: c.sortOrder,
    posts: c._count.posts,
  }));

  return <PostCategoriesView rows={rows} page={page} pages={pageCount(total, per)} total={total} />;
}
