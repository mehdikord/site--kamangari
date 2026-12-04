"use client";

import { TextAreaField, TextField } from "@/components/admin/fields";
import { Card } from "@/components/admin/ui";
import { fa } from "@/lib/format";

/** Meta title/description fields with a search-result preview. */
export function SeoCard({
  path,
  title,
  description,
  fallbackTitle,
  fallbackDescription,
  errors,
  onTitle,
  onDescription,
}: {
  /** Public path segments shown in the preview, e.g. ["blog", "my-post"] */
  path: string[];
  title: string;
  description: string;
  fallbackTitle: string;
  fallbackDescription: string;
  errors: Record<string, string>;
  onTitle: (value: string) => void;
  onDescription: (value: string) => void;
}) {
  return (
    <Card title="سئو" description="اگر خالی بماند، از عنوان و خلاصه استفاده می‌شود.">
      <div className="space-y-4">
        <TextField label="عنوان صفحه" value={title} error={errors.metaTitle} maxLength={255} hint={`${fa(title.length)} نویسه · پیشنهاد: کمتر از ۶۰`} onChange={onTitle} />
        <TextAreaField label="توضیح متا" value={description} error={errors.metaDescription} maxLength={500} hint={`${fa(description.length)} نویسه · پیشنهاد: ۱۲۰ تا ۱۶۰`} onChange={onDescription} />
        <div className="rounded-xl border bg-mist/40 p-4" aria-label="پیش‌نمایش در نتایج جست‌وجو">
          <p className="truncate text-[0.7rem] text-muted-foreground" dir="ltr">example.com › {path.map((p) => p || "…").join(" › ")}</p>
          <p className="mt-0.5 line-clamp-1 text-[0.95rem] text-[#1a0dab]">{title || fallbackTitle || "عنوان صفحه"}</p>
          <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{description || fallbackDescription || "توضیحی برای نمایش در نتایج جست‌وجو وارد نشده است."}</p>
        </div>
      </div>
    </Card>
  );
}
