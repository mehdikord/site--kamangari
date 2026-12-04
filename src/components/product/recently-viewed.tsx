"use client";

import { useMemo } from "react";
import { SectionHead } from "@/components/shared/section-head";
import { useProducts } from "@/lib/catalog-client";
import { useReady, useShop } from "@/lib/store";
import { ProductRail } from "./product-rail";

export function RecentlyViewed({ exclude }: { exclude?: number }) {
  const ready = useReady();
  const recent = useShop((s) => s.recent);
  const ids = useMemo(() => recent.filter((id) => id !== exclude), [recent, exclude]);
  const { products } = useProducts(ready ? ids : []);
  if (!ready || !products.length) return null;
  return (
    <section className="shell pt-9 lg:pt-12">
      <SectionHead title="بازدیدهای اخیر" />
      <ProductRail products={products} label="بازدیدهای اخیر" />
    </section>
  );
}
