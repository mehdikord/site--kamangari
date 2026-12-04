"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, LoaderCircle, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichEditor } from "@/components/admin/editor/rich-editor";
import { DateTimeField, SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { revealFirstError, useFormGuard } from "@/components/admin/form-guard";
import { ImageField } from "@/components/admin/media/media-picker";
import { SeoCard } from "@/components/admin/seo-card";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate } from "@/lib/format";
import type { MediaItem } from "@/lib/media";
import { toSlug } from "@/lib/validation";
import { savePost } from "./actions";
import { POST_STATUS } from "./posts-view";

export interface PostFormValues {
  id?: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  cover: MediaItem | null;
  postCategoryId: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  metaTitle: string;
  metaDescription: string;
  author: string | null;
  createdAt: string | null;
}


/** Rough reading time from the HTML: ~200 words a minute. */
function readingStats(html: string) {
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return { words, minutes: Math.max(1, Math.round(words / 200)) };
}

export function PostForm({ initial, categories }: { initial: PostFormValues; categories: { id: number; name: string }[] }) {
  const router = useRouter();
  const { run, pending, errors } = useAction();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const set = <K extends keyof PostFormValues>(k: K, v: PostFormValues[K]) => setValues((cur) => ({ ...cur, [k]: v }));
  const dirty = JSON.stringify(values) !== saved;
  const formRef = useFormGuard(dirty);
  const stats = readingStats(values.content);
  const savedValues = JSON.parse(saved) as PostFormValues;
  const liveSlug = savedValues.id && savedValues.status === "PUBLISHED" ? savedValues.slug : null;

  async function submit(statusOverride?: PostFormValues["status"]) {
    const status = statusOverride ?? values.status;
    const id = await run(
      () =>
        savePost({
          id: values.id,
          title: values.title,
          slug: values.slug,
          excerpt: values.excerpt,
          content: values.content,
          coverId: values.cover?.id ?? null,
          postCategoryId: values.postCategoryId || null,
          status,
          publishedAt: values.publishedAt,
          metaTitle: values.metaTitle,
          metaDescription: values.metaDescription,
        }),
      { success: values.id ? "نوشته ذخیره شد." : "نوشته ساخته شد.", refresh: !!values.id },
    );
    if (id === undefined) return revealFirstError();
    const next = { ...values, status, id };
    setValues(next);
    setSaved(JSON.stringify(next));
    if (!values.id) router.replace(`/admins/blog/${id}`);
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <PageHeader
        back={{ href: "/admins/blog", label: "نوشته‌های وبلاگ" }}
        title={values.id ? values.title || "ویرایش نوشته" : "نوشته‌ی جدید"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={POST_STATUS[values.status].tone} dot>{POST_STATUS[values.status].label}</Badge>
            {dirty && <span className="text-[#9a5b00]">تغییرات ذخیره نشده است</span>}
          </span>
        }
        actions={
          <>
            {/* link to the saved version, which is what the site shows */}
            {liveSlug && (
              <Button asChild variant="ghost"><Link href={`/blog/${encodeURIComponent(liveSlug)}`} target="_blank"><ExternalLink />مشاهده</Link></Button>
            )}
            {values.status !== "PUBLISHED" && (
              <Button type="button" variant="outline" disabled={pending} onClick={() => submit("PUBLISHED")}>ذخیره و انتشار</Button>
            )}
            <Button type="submit" variant="brand" disabled={pending} className="min-w-28">
              {pending ? <LoaderCircle className="animate-spin" /> : <Save />}
              ذخیره
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <div className="space-y-4">
              <TextField label="عنوان" required value={values.title} error={errors.title} maxLength={255} onChange={(v) => { set("title", v); if (!slugTouched) set("slug", toSlug(v)); }} />
              <TextField label="نامک (نشانی نوشته)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} hint={<span dir="ltr">/blog/{values.slug || "…"}</span>} onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
              <TextAreaField label="خلاصه" hint="در فهرست نوشته‌ها و زیر عنوان نمایش داده می‌شود." value={values.excerpt} error={errors.excerpt} maxLength={1000} onChange={(v) => set("excerpt", v)} />
            </div>
          </Card>

          <Card title="متن نوشته" description={`${fa(stats.words)} واژه · حدود ${fa(stats.minutes)} دقیقه مطالعه`} bodyClassName="p-3 sm:p-4">
            <RichEditor value={values.content} onChange={(v) => set("content", v)} error={errors.content} minHeight="28rem" placeholder="از اینجا بنویسید؛ برای تیتر، تصویر، جدول و ویدیو از نوار ابزار استفاده کنید…" />
          </Card>

          <SeoCard
            path={["blog", values.slug]}
            title={values.metaTitle}
            description={values.metaDescription}
            fallbackTitle={values.title}
            fallbackDescription={values.excerpt}
            errors={errors}
            onTitle={(v) => set("metaTitle", v)}
            onDescription={(v) => set("metaDescription", v)}
          />
        </div>

        <aside className="space-y-4 xl:sticky xl:top-20">
          <Card title="انتشار">
            <div className="space-y-3">
              <SelectField label="وضعیت" value={values.status} onChange={(v) => set("status", v as PostFormValues["status"])} options={[{ value: "DRAFT", label: "پیش‌نویس (دیده نمی‌شود)" }, { value: "PUBLISHED", label: "منتشرشده" }]} />
              <DateTimeField label="زمان انتشار" value={values.publishedAt} error={errors.publishedAt} onChange={(v) => set("publishedAt", v)} hint="خالی یعنی همین حالا. زمان آینده نوشته را زمان‌بندی می‌کند." />
              {(values.author || initial.createdAt) && (
                <dl className="space-y-1 border-t pt-3 text-[0.7rem] text-muted-foreground">
                  {values.author && <div className="flex justify-between gap-2"><dt>نویسنده</dt><dd className="text-foreground">{values.author}</dd></div>}
                  {initial.createdAt && <div className="flex justify-between gap-2"><dt>ساخته‌شده</dt><dd>{faDate(initial.createdAt)}</dd></div>}
                </dl>
              )}
            </div>
          </Card>

          <Card title="دسته">
            <SelectField
              label="دسته‌ی نوشته"
              value={values.postCategoryId}
              error={errors.postCategoryId}
              placeholder="بدون دسته"
              options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
              onChange={(v) => set("postCategoryId", v)}
              hint={<>دسته‌ها را در <Link href="/admins/blog/categories" className="text-brand underline-offset-2 hover:underline">دسته‌های وبلاگ</Link> مدیریت کنید.</>}
            />
          </Card>

          <Card title="تصویر کاور">
            <ImageField label="کاور" value={values.cover} error={errors.coverId} onChange={(v) => set("cover", v)} aspect="aspect-[16/9]" hint="بالای نوشته و در اشتراک‌گذاری نمایش داده می‌شود؛ نسبت ۱۶:۹." />
          </Card>
        </aside>
      </div>
    </form>
  );
}
