"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, LoaderCircle, Lock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RichEditor } from "@/components/admin/editor/rich-editor";
import { SwitchField, TextField } from "@/components/admin/fields";
import { revealFirstError, useFormGuard } from "@/components/admin/form-guard";
import { SeoCard } from "@/components/admin/seo-card";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { toSlug } from "@/lib/validation";
import { savePage } from "./actions";
import { isSystemPage, pagePath, SYSTEM_PAGES } from "./system";

export interface PageFormValues {
  id?: number;
  title: string;
  slug: string;
  content: string;
  isActive: boolean;
  metaTitle: string;
  metaDescription: string;
}

const summaryOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);

export function PageForm({ initial }: { initial: PageFormValues }) {
  const router = useRouter();
  const { run, pending, errors } = useAction();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const set = <K extends keyof PageFormValues>(k: K, v: PageFormValues[K]) => setValues((cur) => ({ ...cur, [k]: v }));
  const dirty = JSON.stringify(values) !== saved;
  const formRef = useFormGuard(dirty);
  // the slug of a stored system page is locked; a new page may still take a free system slug
  const locked = !!initial.id && isSystemPage(initial.slug);

  async function submit() {
    const id = await run(() => savePage({ id: values.id, title: values.title, slug: values.slug, content: values.content, isActive: values.isActive, metaTitle: values.metaTitle, metaDescription: values.metaDescription }), {
      success: values.id ? "صفحه ذخیره شد." : "صفحه ساخته شد.",
      refresh: !!values.id,
    });
    if (id === undefined) return revealFirstError();
    const next = { ...values, id };
    setValues(next);
    setSaved(JSON.stringify(next));
    if (!values.id) router.replace(`/admins/pages/${id}`);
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
        back={{ href: "/admins/pages", label: "صفحات" }}
        title={values.id ? values.title || "ویرایش صفحه" : "صفحه‌ی جدید"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={values.isActive ? "success" : "neutral"} dot>{values.isActive ? "فعال" : "غیرفعال"}</Badge>
            {locked && <Badge tone="info"><Lock className="size-3" aria-hidden="true" />صفحه‌ی سیستمی</Badge>}
            {dirty && <span className="text-[#9a5b00]">تغییرات ذخیره نشده است</span>}
          </span>
        }
        actions={
          <>
            {values.id && initial.isActive && (
              <Button asChild variant="ghost"><Link href={pagePath(initial.slug)} target="_blank"><ExternalLink />مشاهده</Link></Button>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="عنوان" required value={values.title} error={errors.title} maxLength={255} onChange={(v) => { set("title", v); if (!slugTouched && !locked) set("slug", toSlug(v)); }} />
              <TextField
                label="نامک (نشانی صفحه)"
                required
                dir="ltr"
                value={values.slug}
                error={errors.slug}
                maxLength={120}
                readOnly={locked}
                className={locked ? "[&_input]:bg-mist [&_input]:text-muted-foreground" : undefined}
                hint={locked ? `${SYSTEM_PAGES[initial.slug].label} — نامک ثابت است.` : <span dir="ltr">{pagePath(values.slug || "…")}</span>}
                onChange={(v) => { setSlugTouched(true); set("slug", v); }}
              />
            </div>
          </Card>

          <Card title="متن صفحه" description="برای بخش‌بندی از تیترها استفاده کنید؛ تیترهای اصلی در فهرست صفحه نمایش داده می‌شوند." bodyClassName="p-3 sm:p-4">
            <RichEditor value={values.content} onChange={(v) => set("content", v)} error={errors.content} minHeight="28rem" placeholder="متن صفحه را بنویسید…" />
          </Card>

          <SeoCard
            path={pagePath(values.slug).split("/").filter(Boolean)}
            title={values.metaTitle}
            description={values.metaDescription}
            fallbackTitle={values.title}
            fallbackDescription={summaryOf(values.content)}
            errors={errors}
            onTitle={(v) => set("metaTitle", v)}
            onDescription={(v) => set("metaDescription", v)}
          />
        </div>

        <aside className="space-y-4 xl:sticky xl:top-20">
          <Card title="نمایش">
            <SwitchField label="صفحه فعال است" description="صفحه‌ی غیرفعال در سایت پیدا نمی‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
          </Card>
        </aside>
      </div>
    </form>
  );
}
