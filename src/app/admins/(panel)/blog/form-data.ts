import "server-only";
import { db } from "@/server/db";
import { toMediaItem } from "@/server/services/media";
import type { PostFormValues } from "./post-form";

export const emptyPost = (): PostFormValues => ({
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  cover: null,
  postCategoryId: "",
  status: "DRAFT",
  publishedAt: null,
  metaTitle: "",
  metaDescription: "",
  author: null,
  createdAt: null,
});

export async function postCategoryOptions() {
  const categories = await db.postCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } });
  return categories.map((c) => ({ id: Number(c.id), name: c.name }));
}

export async function postFormValues(id: bigint): Promise<PostFormValues | null> {
  const p = await db.post.findUnique({ where: { id }, include: { cover: true, author: { select: { name: true } } } });
  if (!p) return null;
  return {
    id: Number(p.id),
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt ?? "",
    content: p.content,
    cover: p.cover ? toMediaItem(p.cover) : null,
    postCategoryId: p.postCategoryId ? String(p.postCategoryId) : "",
    status: p.status,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    metaTitle: p.metaTitle ?? "",
    metaDescription: p.metaDescription ?? "",
    author: p.author?.name ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}
