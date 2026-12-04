"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { useAddToCart } from "@/components/product/use-add-to-cart";
import { EmptyState } from "@/components/shared/empty-state";
import { Loading } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import type { Product } from "@/data/types";
import { fa, faRating, toman } from "@/lib/format";
import { basePrice, productDiscount } from "@/lib/product";
import { useReady, useShop } from "@/lib/store";

type Compared = Omit<Product, "description" | "metaTitle" | "metaDescription">;

/** Products with their spec tables; refetched when the compare list changes. */
function useCompared(ids: number[], enabled: boolean) {
  const key = ids.join(",");
  const [state, setState] = useState<{ key: string; items: Compared[] } | null>(null);
  useEffect(() => {
    if (!enabled || !key) return;
    let live = true;
    fetch(`/api/products?specs=1&ids=${key}`)
      .then((response) => (response.ok ? (response.json() as Promise<Compared[]>) : []))
      .then((items) => live && setState({ key, items }))
      .catch(() => live && setState({ key, items: [] }));
    return () => {
      live = false;
    };
  }, [key, enabled]);
  if (!key) return { loaded: true, items: [] as Compared[] };
  // keep showing the previous table while one product is removed
  const items = (state?.items ?? []).filter((p) => ids.includes(p.id));
  return { loaded: !!state, items };
}

export function CompareView() {
  const ready = useReady();
  const ids = useShop((s) => s.compare);
  const toggle = useShop((s) => s.toggleCompare);
  const addToCart = useAddToCart();
  const { loaded, items } = useCompared(ids, ready);

  if (!ready || !loaded) return <Loading />;
  if (!items.length) return <EmptyState title="فهرست مقایسه خالی است" text="با انتخاب نشان مقایسه، تا چهار کالا را هم‌زمان مقایسه کنید." />;

  const labels = [...new Set(items.flatMap((p) => p.specs.map(([label]) => label)))];
  const rows: [string, string[]][] = [
    ["قیمت", items.map((p) => toman(basePrice(p)))],
    ["تخفیف", items.map((p) => (productDiscount(p) ? `${fa(productDiscount(p))}٪` : "ندارد"))],
    ["امتیاز", items.map((p) => (p.reviewsCount ? `${faRating(p.rating)} از ${fa(p.reviewsCount)} دیدگاه` : "بدون دیدگاه"))],
    ["موجودی", items.map((p) => (p.stock ? "موجود" : "ناموجود"))],
    ["تخفیف عمده", items.map((p) => (p.bulk ? `${fa(p.bulk.percent)}٪ از ${fa(p.bulk.min)} عدد` : "ندارد"))],
    ...labels.map((label): [string, string[]] => [label, items.map((p) => p.specs.find(([l]) => l === label)?.[1] ?? "ندارد")]),
  ];
  const sticky = "sticky start-0 z-10 bg-white p-3 text-start";

  return (
    <div className="shell overflow-x-auto py-5 lg:py-7">
      <table className="w-full table-fixed text-xs" style={{ minWidth: `${7 + items.length * 11}rem` }}>
        <thead>
          <tr>
            <th scope="col" className={`${sticky} w-28`}><span className="sr-only">ویژگی</span></th>
            {items.map((product) => (
              <th key={product.id} scope="col" className="relative p-2 align-top font-normal">
                <button type="button" aria-label={`حذف ${product.name}`} onClick={() => toggle(product.id)} className="absolute end-3 top-3 z-[1] grid size-9 place-items-center rounded-full bg-secondary">
                  <X className="size-4" />
                </button>
                <Link href={`/product/${product.slug}`}>
                  <Image src={product.images[0]} alt="" width={240} height={240} className="aspect-square w-full rounded-2xl bg-mist object-contain" />
                  <span className="mt-2 block min-h-12 font-bold">{product.name}</span>
                </Link>
                <Button size="sm" disabled={!product.stock} onClick={() => addToCart(product, product.options[0])} className="mt-2 w-full">افزودن به سبد</Button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, values]) => (
            <tr key={label} className="border-b">
              <th scope="row" className={`${sticky} text-muted-foreground`}>{label}</th>
              {values.map((value, i) => (
                <td key={items[i].id} className="p-3 text-center font-semibold">{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
