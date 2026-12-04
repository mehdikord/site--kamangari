import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
import { Steps } from "@/components/checkout/steps";
import { PageHead } from "@/components/shared/page-head";
import { byPopular, diverse } from "@/lib/product";
import { getProducts, toCard } from "@/server/queries/catalog";

export const metadata: Metadata = { title: "سبد خرید" };

export default async function CartPage() {
  // popular, affordable add-ons from several categories; the view drops what is already in the cart
  const products = await getProducts();
  const suggestions = diverse([...products].sort((a, b) => a.options[0].price - b.options[0].price).slice(0, 60).sort(byPopular), 12).map(toCard);
  return (
    <>
      <PageHead title="سبد خرید">
        <Steps current={0} />
      </PageHead>
      <CartView suggestions={suggestions} />
    </>
  );
}
