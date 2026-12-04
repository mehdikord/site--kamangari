import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import type { ProductCard, Review } from "@/data/types";
import type { ShippingOption } from "@/lib/pricing";
import { mediaUrl } from "@/lib/media";
import { TAGS } from "../cache";
import { db } from "../db";
import { getCategories, getProducts, toCard } from "./catalog";
import { getPresentedSettings } from "./settings";
import { faDay } from "@/lib/format";


async function loadShipping(): Promise<ShippingOption[]> {
  const rows = await db.shippingMethod.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  return rows.map((m) => ({ code: m.code, name: m.name, eta: m.eta, cost: m.cost, freeEligible: m.freeEligible, province: m.province }));
}

export const getShippingMethods = cache(unstable_cache(loadShipping, ["storefront-shipping"], { tags: [TAGS.commerce] }));

/** Everything the header, footer and client components share, loaded once per request. */
export const getShellData = cache(async () => {
  const [settings, categories, products, shipping] = await Promise.all([getPresentedSettings(), getCategories(), getProducts(), getShippingMethods()]);

  // best seller per category for the mega menu (newest wins while nothing has sold yet)
  const featured: Record<string, ProductCard> = {};
  for (const product of products) {
    if (product.stock === 0) continue;
    const current = featured[product.category];
    if (!current || product.sold > current.sold || (product.sold === current.sold && product.added > current.added)) featured[product.category] = toCard(product);
  }

  return {
    site: settings.site,
    freeShippingFrom: settings.commerce.freeShippingFrom,
    categories,
    featured,
    shipping,
  };
});

export type ShellData = Awaited<ReturnType<typeof getShellData>>;

/* ------------------------------------------------------------------ content */

async function loadFaq() {
  const groups = await db.faqCategory.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { faqs: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
  });
  return groups
    .filter((g) => g.faqs.length)
    .map((g) => ({ id: g.slug, title: g.title, items: g.faqs.map((f) => ({ q: f.question, a: f.answer, home: f.showOnHome })) }));
}

export const getFaq = cache(unstable_cache(loadFaq, ["storefront-faq"], { tags: [TAGS.content] }));

async function loadTestimonials(): Promise<Review[]> {
  const rows = await db.testimonial.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 24 });
  return rows.map((t) => ({ id: String(t.id), author: t.authorName, city: t.city ?? "", rating: t.rating, date: "", body: t.body }));
}

export const getTestimonials = cache(unstable_cache(loadTestimonials, ["storefront-testimonials"], { tags: [TAGS.content] }));

async function loadPage(slug: string) {
  const page = await db.page.findUnique({ where: { slug } });
  if (!page?.isActive) return null;
  return { title: page.title, content: page.content, metaTitle: page.metaTitle, metaDescription: page.metaDescription, updatedAt: page.updatedAt.getTime() };
}

export const getPage = cache((slug: string) => unstable_cache(loadPage, ["storefront-page"], { tags: [TAGS.content] })(slug));

/* ------------------------------------------------------------------ reviews */

async function loadReviews(productId: number): Promise<Review[]> {
  const rows = await db.review.findMany({
    where: { productId: BigInt(productId), status: "APPROVED" },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return rows.map((r) => ({ id: String(r.id), author: r.authorName, city: r.city ?? "", rating: r.rating, date: faDay(r.createdAt), body: r.body, reply: r.adminReply }));
}

export const getProductReviews = cache((productId: number) => unstable_cache(loadReviews, ["storefront-reviews"], { tags: [TAGS.reviews] })(productId));

/* ------------------------------------------------------------------ blog */

export interface PostCard {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  cover: string | null;
  category: { slug: string; name: string } | null;
  publishedAt: number;
}

const livePost = () => ({ status: "PUBLISHED" as const, OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }] });

async function loadPosts(): Promise<PostCard[]> {
  const rows = await db.post.findMany({
    where: livePost(),
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    select: { id: true, slug: true, title: true, excerpt: true, publishedAt: true, createdAt: true, cover: { select: { path: true } }, category: { select: { slug: true, name: true } } },
  });
  return rows.map((p) => ({
    id: Number(p.id),
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt ?? "",
    cover: p.cover ? mediaUrl(p.cover.path) : null,
    category: p.category,
    publishedAt: (p.publishedAt ?? p.createdAt).getTime(),
  }));
}

// scheduled posts appear within five minutes of their time
export const getPosts = cache(unstable_cache(loadPosts, ["storefront-posts"], { tags: [TAGS.blog], revalidate: 300 }));

async function loadPost(slug: string) {
  const post = await db.post.findFirst({
    where: { slug, ...livePost() },
    include: { cover: { select: { path: true, alt: true } }, category: { select: { slug: true, name: true } }, author: { select: { name: true } } },
  });
  if (!post) return null;
  return {
    id: Number(post.id),
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt ?? "",
    content: post.content,
    cover: post.cover ? mediaUrl(post.cover.path) : null,
    coverAlt: post.cover?.alt ?? "",
    category: post.category,
    author: post.author?.name ?? null,
    publishedAt: (post.publishedAt ?? post.createdAt).getTime(),
    updatedAt: post.updatedAt.getTime(),
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
  };
}

export const getPost = cache((slug: string) => unstable_cache(loadPost, ["storefront-post"], { tags: [TAGS.blog], revalidate: 300 })(slug));

export const getPostCategories = cache(
  unstable_cache(
    async () => (await db.postCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { slug: true, name: true, description: true } })),
    ["storefront-post-categories"],
    { tags: [TAGS.blog] },
  ),
);
