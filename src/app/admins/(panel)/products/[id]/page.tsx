import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { productFormOptions, productFormValues } from "../form-data";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "ویرایش محصول" };

export default async function EditProductPage({ params }: PageProps<"/admins/products/[id]">) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();
  const [values, { categories, brands, attributes }] = await Promise.all([productFormValues(BigInt(id)), productFormOptions()]);
  if (!values) notFound();
  return <ProductForm key={values.id} initial={values} categories={categories} brands={brands} attributes={attributes} />;
}
