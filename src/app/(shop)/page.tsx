import { CircleHelp, Sparkles } from "lucide-react";
import { Builder } from "@/components/home/builder";
import { CategoriesSection } from "@/components/home/categories-section";
import { Features } from "@/components/home/features";
import { FlashDeals } from "@/components/home/flash-deals";
import { Hero } from "@/components/home/hero";
import { Popular } from "@/components/home/popular";
import { PromoGrid } from "@/components/home/promo-grid";
import { QuickLinks } from "@/components/home/quick-links";
import { Testimonials } from "@/components/home/testimonials";
import { WholesaleBand } from "@/components/home/wholesale-band";
import { ProductRail } from "@/components/product/product-rail";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { FaqList } from "@/components/shared/faq-list";
import { SectionHead } from "@/components/shared/section-head";
import { BUILDER_SLUGS } from "@/components/home/builder-groups";
import { buildSlides } from "@/components/home/hero-slides";
import { byNewest, byPopular, diverse } from "@/lib/product";
import { shopHref } from "@/lib/shop-query";
import { getCategories, getProducts, toCard } from "@/server/queries/catalog";
import { getSettings } from "@/server/queries/settings";
import { getFaq, getTestimonials } from "@/server/queries/storefront";

export default async function HomePage() {
  const [all, categories, faq, testimonials, settings] = await Promise.all([getProducts(), getCategories(), getFaq(), getTestimonials(), getSettings()]);
  const products = all.map(toCard);
  const counts = Object.fromEntries(categories.map((c) => [c.slug, products.filter((p) => p.category === c.slug).length]));
  const popular = [...products].sort((a, b) => byPopular(a, b) || byNewest(a, b));
  const flash = products.filter((p) => p.flash && p.stock > 0);
  const groups = [
    { id: "all", label: "همه", icon: "grid", products: diverse(popular, 10) },
    ...categories
      .map((c) => ({ id: c.slug, label: c.name, icon: c.icon, products: popular.filter((p) => p.category === c.slug && p.stock > 0).slice(0, 10) }))
      .filter((g) => g.products.length > 0),
  ];
  // questions marked for the home page, else the first of each group
  const flagged = faq.flatMap((g) => g.items.filter((i) => i.home));
  const questions = (flagged.length ? flagged : faq.flatMap((g) => g.items.slice(0, 2))).slice(0, 6);
  const half = Math.ceil(questions.length / 2);
  const builderParts = products.filter((p) => BUILDER_SLUGS.includes(p.slug));
  const featured = flash.find((p) => p.category === "hookah") ?? flash[0] ?? popular.find((p) => p.stock > 0);

  return (
    <>
      <Hero featured={featured} slides={buildSlides(products, new Set(categories.map((c) => c.slug)))} siteName={settings.general.name} />
      <QuickLinks />
      <CategoriesSection categories={categories} counts={counts} total={products.length} />
      {flash.length > 0 && <FlashDeals products={flash} />}
      <PromoGrid />
      <Popular groups={groups} />
      {builderParts.length > 0 && <Builder parts={builderParts} />}
      <section className="shell pt-9 lg:pt-12">
        <SectionHead icon={Sparkles} title="جدیدترین محصولات" href={shopHref({ sort: "newest" })} />
        <ProductRail products={diverse([...products].sort(byNewest), 10)} label="جدیدترین محصولات" />
      </section>
      <WholesaleBand />
      <Features />
      <Testimonials testimonials={testimonials} />
      {questions.length > 0 && (
        <section className="shell pt-9 lg:pt-12">
          <SectionHead icon={CircleHelp} title="سوالات متداول" href="/faq" />
          <div className="grid items-start gap-2 lg:grid-cols-2 lg:gap-3">
            <FaqList items={questions.slice(0, half)} />
            <FaqList items={questions.slice(half)} />
          </div>
        </section>
      )}
      <RecentlyViewed />
    </>
  );
}
