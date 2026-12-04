import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Newspaper } from "lucide-react";
import { cn } from "cn";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHead } from "@/components/shared/page-head";
import { fa } from "@/lib/format";
import { getPostCategories, getPosts } from "@/server/queries/storefront";

export const metadata: Metadata = { title: "وبلاگ", description: "راهنمای خرید، نگهداری و آشنایی با محصولات." };

const PER_PAGE = 12;
const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tehran" });

function href(category: string | null, page = 1) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/blog?${query}` : "/blog";
}

export default async function BlogPage({ searchParams }: PageProps<"/blog">) {
  const params = await searchParams;
  const [posts, categories] = await Promise.all([getPosts(), getPostCategories()]);
  const active = typeof params.category === "string" && categories.some((c) => c.slug === params.category) ? params.category : null;
  const filtered = active ? posts.filter((p) => p.category?.slug === active) : posts;
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const items = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const used = categories.filter((c) => posts.some((p) => p.category?.slug === c.slug));

  return (
    <>
      <PageHead title="وبلاگ" description="راهنمای خرید، نگهداری و آشنایی با محصولات.">
        {used.length > 0 && (
          <ul className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto" aria-label="دسته‌های وبلاگ">
            {[{ slug: null, name: "همه" }, ...used].map((c) => (
              <li key={c.slug ?? "all"} className="shrink-0">
                <Link href={href(c.slug)} aria-current={active === c.slug ? "true" : undefined} className={cn("flex h-10 items-center rounded-xl px-3.5 text-xs whitespace-nowrap transition-colors", active === c.slug ? "bg-carbon text-white" : "bg-white hover:bg-secondary")}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PageHead>

      {items.length === 0 ? (
        <EmptyState title="هنوز نوشته‌ای منتشر نشده است" text="به‌زودی راهنماها و مطالب خواندنی در این بخش قرار می‌گیرند." />
      ) : (
        <div className="shell py-5 lg:py-7">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((post, i) => (
              <li key={post.id} className="min-w-0">
                <article className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-white transition-colors hover:border-input">
                  <Link href={`/blog/${post.slug}`} className="relative block aspect-[16/9] bg-mist" tabIndex={-1} aria-hidden="true">
                    {post.cover ? (
                      <Image src={post.cover} alt="" fill sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 45vw, 100vw" loading={i < 3 ? "eager" : "lazy"} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <span className="grid size-full place-items-center text-muted-foreground"><Newspaper className="size-8" /></span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-[0.7rem] text-muted-foreground">
                      {post.category && <span className="font-semibold text-brand">{post.category.name} · </span>}
                      <time dateTime={new Date(post.publishedAt).toISOString()}>{dateFormat.format(post.publishedAt)}</time>
                    </p>
                    <h2 className="heading mt-1.5 text-sm leading-7 lg:text-base">
                      <Link href={`/blog/${post.slug}`} className="line-clamp-2 hover:text-brand">{post.title}</Link>
                    </h2>
                    {post.excerpt && <p className="mt-1.5 line-clamp-3 text-xs leading-6 text-muted-foreground">{post.excerpt}</p>}
                  </div>
                </article>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav aria-label="صفحه‌بندی" className="mt-6 flex items-center justify-center gap-2 text-xs">
              {page > 1 && <Link href={href(active, page - 1)} className="flex h-10 items-center gap-1 rounded-xl border px-3 hover:bg-mist"><ChevronRight className="size-4" />قبلی</Link>}
              <span className="px-2 text-muted-foreground">صفحه‌ی {fa(page)} از {fa(pages)}</span>
              {page < pages && <Link href={href(active, page + 1)} className="flex h-10 items-center gap-1 rounded-xl border px-3 hover:bg-mist">بعدی<ChevronLeft className="size-4" /></Link>}
            </nav>
          )}
        </div>
      )}
    </>
  );
}
