import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Crumbs } from "@/components/shared/page-head";
import { getPost, getPosts } from "@/server/queries/storefront";

const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Tehran" });

async function postFrom(params: Promise<{ slug: string }>) {
  const { slug } = await params;
  try {
    return await getPost(decodeURIComponent(slug));
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = await postFrom(params);
  if (!post) return {};
  const title = post.metaTitle || post.title;
  const description = post.metaDescription || post.excerpt || undefined;
  return {
    title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { type: "article", title, description, images: post.cover ? [post.cover] : undefined, publishedTime: new Date(post.publishedAt).toISOString() },
  };
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const post = await postFrom(params);
  if (!post) notFound();
  const related = (await getPosts()).filter((p) => p.id !== post.id && (!post.category || p.category?.slug === post.category.slug)).slice(0, 3);

  return (
    <article className="shell max-w-3xl py-5 lg:py-8">
      <Crumbs items={[{ label: "وبلاگ", href: "/blog" }, ...(post.category ? [{ label: post.category.name, href: `/blog?category=${encodeURIComponent(post.category.slug)}` }] : []), { label: post.title }]} />
      <header className="mt-4">
        <h1 className="heading title-page leading-snug">{post.title}</h1>
        <p className="mt-2 text-xs text-muted-foreground">
          <time dateTime={new Date(post.publishedAt).toISOString()}>{dateFormat.format(post.publishedAt)}</time>
          {post.author && <> · {post.author}</>}
        </p>
        {post.excerpt && <p className="mt-3 text-sm leading-8 text-muted-foreground">{post.excerpt}</p>}
      </header>
      {post.cover && (
        <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded-2xl bg-mist">
          <Image src={post.cover} alt={post.coverAlt} fill priority sizes="(min-width: 48rem) 48rem, 100vw" className="object-cover" />
        </div>
      )}
      {/* sanitised when the editor saved it */}
      <div className="rich-content mt-6" dangerouslySetInnerHTML={{ __html: post.content }} />

      {related.length > 0 && (
        <aside className="mt-10 border-t pt-6" aria-labelledby="related-title">
          <h2 id="related-title" className="heading text-sm lg:text-base">نوشته‌های مرتبط</h2>
          <ul className="mt-3 space-y-2">
            {related.map((p) => (
              <li key={p.id}>
                <Link href={`/blog/${p.slug}`} className="block rounded-xl bg-mist px-4 py-3 text-[0.8125rem] font-semibold hover:text-brand">{p.title}</Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}
