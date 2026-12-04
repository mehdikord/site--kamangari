import type { Metadata } from "next";
import { emptyProduct, productFormOptions } from "../form-data";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "محصول جدید" };

export default async function NewProductPage() {
  const { categories, brands, attributes } = await productFormOptions();
  return <ProductForm initial={emptyProduct()} categories={categories} brands={brands} attributes={attributes} />;
}
