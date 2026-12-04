import type { Metadata } from "next";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { listParams, oneOf, pageCount, param } from "@/server/list";
import { mediaUrl } from "@/lib/media";
import { PostsView, type PostRow } from "./posts-view";

export const metadata: Metadata = { title: "نوشته‌های وبلاگ" };

const STATUSES = ["DRAFT", "PUBLISHED"] as const;

export default async function PostsPage({ searchParams }: PageProps<"/admins/blog">) {
  const params = await searchParams;
  const { page, per, q, skip, take } = listParams(params, 20);
  const status = oneOf(param(params, "status"), STATUSES);
  const category = param(params, "category");

  const where: Prisma.PostWhereInput = {
    ...(q && { OR: [{ title: { contains: q } }, { slug: { contains: q } }] }),
    ...(status && { status }),
    ...(category === "none" ? { postCategoryId: null } : /^\d+$/.test(category) ? { postCategoryId: BigInt(category) } : {}),
  };

  const [total, posts, categories, counts] = await Promise.all([
    db.post.count({ where }),
    db.post.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip,
      take,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        publishedAt: true,
        updatedAt: true,
        cover: { select: { path: true } },
        category: { select: { name: true } },
        author: { select: { name: true } },
      },
    }),
    db.postCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.post.groupBy({ by: ["status"], _count: true }),
  ]);

  const rows: PostRow[] = posts.map((p) => ({
    id: Number(p.id),
    title: p.title,
    slug: p.slug,
    status: p.status,
    cover: p.cover ? mediaUrl(p.cover.path) : null,
    category: p.category?.name ?? null,
    author: p.author?.name ?? null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  }));

  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count])) as Partial<Record<PostRow["status"], number>>;

  return (
    <PostsView
      rows={rows}
      page={page}
      pages={pageCount(total, per)}
      total={total}
      categories={[...categories.map((c) => ({ value: String(c.id), label: c.name })), { value: "none", label: "بدون دسته" }]}
      statusCounts={statusCounts}
    />
  );
}
