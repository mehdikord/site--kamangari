import type { Metadata } from "next";
import { PageForm, type PageFormValues } from "../page-form";

export const metadata: Metadata = { title: "صفحه‌ی جدید" };

const EMPTY: PageFormValues = { title: "", slug: "", content: "", isActive: true, metaTitle: "", metaDescription: "" };

export default function NewPagePage() {
  return <PageForm initial={EMPTY} />;
}
