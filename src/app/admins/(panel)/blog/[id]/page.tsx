import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { postCategoryOptions, postFormValues } from "../form-data";
import { PostForm } from "../post-form";

export const metadata: Metadata = { title: "ویرایش نوشته" };

export default async function EditPostPage({ params }: PageProps<"/admins/blog/[id]">) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();
  const [values, categories] = await Promise.all([postFormValues(BigInt(id)), postCategoryOptions()]);
  if (!values) notFound();
  return <PostForm key={values.id} initial={values} categories={categories} />;
}
