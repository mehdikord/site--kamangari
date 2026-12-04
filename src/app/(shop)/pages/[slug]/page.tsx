import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ContentPage } from "@/components/shared/content-page";
import { getPage } from "@/server/queries/storefront";

/** Pages that have their own address keep it. */
const OWN_ROUTES: Record<string, string> = { terms: "/terms" };

async function pageFrom(params: Promise<{ slug: string }>) {
  const { slug } = await params;
  let decoded: string;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    return { slug, page: null };
  }
  return { slug: decoded, page: await getPage(decoded) };
}

export async function generateMetadata({ params }: PageProps<"/pages/[slug]">): Promise<Metadata> {
  const { page } = await pageFrom(params);
  return page ? { title: page.metaTitle || page.title, description: page.metaDescription ?? undefined } : {};
}

export default async function Page({ params }: PageProps<"/pages/[slug]">) {
  const { slug, page } = await pageFrom(params);
  if (OWN_ROUTES[slug]) permanentRedirect(OWN_ROUTES[slug]);
  if (!page) notFound();
  return <ContentPage title={page.title} html={page.content} />;
}
