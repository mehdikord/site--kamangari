import type { Metadata } from "next";
import { emptyPost, postCategoryOptions } from "../form-data";
import { PostForm } from "../post-form";

export const metadata: Metadata = { title: "نوشته‌ی جدید" };

export default async function NewPostPage() {
  return <PostForm initial={emptyPost()} categories={await postCategoryOptions()} />;
}
