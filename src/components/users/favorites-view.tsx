"use client";

import { useRouter } from "next/navigation";
import { Heart, ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ProductCard } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/lib/catalog-client";
import { fa } from "@/lib/format";
import { useReady, useShop } from "@/lib/store";
import { EmptyPanel, PanelHead } from "./ui";

/** The wishlist, kept in step with the account by the session sync; removing the heart removes it here too. */
export function FavoritesView() {
  const router = useRouter();
  const ready = useReady();
  const ids = useShop((s) => s.wishlist);
  const add = useShop((s) => s.add);
  const { products, loaded } = useProducts(ready ? ids : []);
  const available = products.filter((p) => p.stock > 0);

  function addAll() {
    const added = available.reduce((sum, p) => sum + (add(p, p.options[0].id, 1) ? 1 : 0), 0);
    if (!added) return toast.error("این کالاها پیش‌تر به سبد خرید افزوده شده‌اند.");
    toast.success(`${fa(added)} کالا به سبد خرید افزوده شد`, { action: { label: "مشاهده‌ی سبد", onClick: () => router.push("/cart") } });
  }

  return (
    <div>
      <PanelHead title="علاقه‌مندی‌ها" text="کالاهایی که نشان کرده‌اید، روی همه‌ی دستگاه‌هایی که با این حساب وارد می‌شوید.">
        {available.length > 1 && (
          <Button variant="outline" className="h-10 rounded-xl" onClick={addAll}>
            <ShoppingBag />
            افزودن موجودها به سبد
          </Button>
        )}
      </PanelHead>

      {!ready || !loaded ? (
        <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-mist" />
          ))}
        </ul>
      ) : products.length ? (
        <motion.ul layout className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:gap-3 xl:grid-cols-4">
          <AnimatePresence initial={false}>
            {products.map((product) => (
              <motion.li key={product.id} layout exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.2 }} className="min-w-0">
                <ProductCard product={product} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <EmptyPanel icon={Heart} title="فهرست علاقه‌مندی‌ها خالی است" text="روی نشان قلب هر محصول بزنید تا اینجا ذخیره شود و بعداً سراغش بیایید." href="/shop" action="گشتن در فروشگاه" />
      )}
    </div>
  );
}
