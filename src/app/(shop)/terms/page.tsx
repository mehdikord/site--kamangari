import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentPage } from "@/components/shared/content-page";
import { getPage } from "@/server/queries/storefront";

/** The terms live in the admin panel as the page with the slug "terms". */
const SLUG = "terms";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage(SLUG);
  return page ? { title: page.metaTitle || page.title, description: page.metaDescription ?? undefined } : { title: "قوانین و مقررات" };
}

export default async function TermsPage() {
  const page = await getPage(SLUG);
  if (!page) notFound();
  return <ContentPage title={page.title} html={page.content} warning />;
}
