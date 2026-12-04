import type { Metadata } from "next";
import { MediaLibrary } from "@/components/admin/media/media-library";
import { PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = { title: "رسانه" };

export default function MediaPage() {
  return (
    <>
      <PageHeader title="رسانه" description="همه‌ی تصاویر، ویدیوها و فایل‌های سایت. فایل‌ها را بکشید و رها کنید تا بارگذاری شوند." />
      <MediaLibrary className="h-[calc(100svh-12rem)] min-h-[34rem]" />
    </>
  );
}
