import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { PageForm } from "../page-form";

export const metadata: Metadata = { title: "ویرایش صفحه" };

export default async function EditPagePage({ params }: PageProps<"/admins/pages/[id]">) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();
  const page = await db.page.findUnique({ where: { id: BigInt(id) } });
  if (!page) notFound();
  return (
    <PageForm
      key={Number(page.id)}
      initial={{
        id: Number(page.id),
        title: page.title,
        slug: page.slug,
        content: page.content,
        isActive: page.isActive,
        metaTitle: page.metaTitle ?? "",
        metaDescription: page.metaDescription ?? "",
      }}
    />
  );
}
