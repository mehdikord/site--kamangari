import type { Metadata } from "next";
import { StorefrontShell } from "@/components/layout/storefront-shell";
import { getSettings } from "@/server/queries/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { general, seo } = await getSettings();
  const name = seo.titleSuffix || general.name;
  return {
    title: { default: general.slogan ? `${general.name} | ${general.slogan}` : general.name, template: `%s | ${name}` },
    description: seo.description || general.intro,
    applicationName: general.name,
    other: { rating: "adult" },
    robots: seo.noIndex ? { index: false, follow: false } : undefined,
  };
}

export default function ShopLayout({ children }: LayoutProps<"/">) {
  return <StorefrontShell>{children}</StorefrontShell>;
}
