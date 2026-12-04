"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, LoaderCircle, Plus, Save, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AttributeField, isDraftFilled, type AttributeDraft } from "@/components/admin/attribute-field";
import { RichEditor } from "@/components/admin/editor/rich-editor";
import { DateTimeField, NumberField, SelectField, SwitchField, TagListField, TextAreaField, TextField } from "@/components/admin/fields";
import { GalleryField } from "@/components/admin/media/media-picker";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, toman } from "@/lib/format";
import type { AttributeDef } from "@/lib/attributes";
import type { MediaItem } from "@/lib/media";
import { toSlug } from "@/lib/validation";
import { saveProduct } from "./actions";
import { PRODUCT_STATUS } from "./products-view";

export interface CategoryOption {
  id: number;
  name: string;
  types: { id: number; name: string }[];
  /** Attributes attached to the category, in display order */
  attributeIds: number[];
}

interface OptionRow {
  key: string;
  id: number | null;
  label: string;
  price: string;
  comparePrice: string;
  sku: string;
}

export interface ProductFormValues {
  id?: number;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  productTypeId: string;
  brandId: string;
  summary: string;
  description: string;
  optionLabel: string;
  options: OptionRow[];
  stock: string;
  isFlash: boolean;
  flashEndsAt: string | null;
  bulkMin: string;
  bulkPercent: string;
  features: string[];
  /** Keyed by attribute id; kept for every category visited, only the current category's are saved */
  attributes: Record<string, AttributeDraft>;
  images: MediaItem[];
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  publishedAt: string | null;
  metaTitle: string;
  metaDescription: string;
}

const key = () => Math.random().toString(36).slice(2);


function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function ProductForm({ initial, categories, brands, attributes }: { initial: ProductFormValues; categories: CategoryOption[]; brands: { id: number; name: string }[]; attributes: AttributeDef[] }) {
  const router = useRouter();
  const { run, pending, errors } = useAction();
  const [values, setValues] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const set = <K extends keyof ProductFormValues>(k: K, v: ProductFormValues[K]) => setValues((cur) => ({ ...cur, [k]: v }));
  const dirty = JSON.stringify(values) !== saved;
  const formRef = useRef<HTMLFormElement>(null);

  const category = useMemo(() => categories.find((c) => String(c.id) === values.categoryId), [categories, values.categoryId]);
  const types = category?.types ?? [];
  const categoryAttributes = useMemo(() => {
    const byId = new Map(attributes.map((a) => [a.id, a]));
    return (category?.attributeIds ?? []).map((id) => byId.get(id)).filter((a): a is AttributeDef => !!a);
  }, [attributes, category]);
  const filledAttributes = categoryAttributes.filter((a) => isDraftFilled(a, values.attributes[a.id])).length;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function submit(statusOverride?: ProductFormValues["status"]) {
    const status = statusOverride ?? values.status;
    const payload = {
      id: values.id,
      name: values.name,
      slug: values.slug,
      sku: values.sku,
      categoryId: values.categoryId,
      productTypeId: values.productTypeId || null,
      brandId: values.brandId || null,
      summary: values.summary,
      description: values.description,
      optionLabel: values.optionLabel,
      options: values.options.map((o) => ({ id: o.id, label: o.label, price: o.price, comparePrice: o.comparePrice, sku: o.sku })),
      stock: values.stock,
      isFlash: values.isFlash,
      flashEndsAt: values.flashEndsAt,
      bulkMin: values.bulkMin,
      bulkPercent: values.bulkPercent,
      features: values.features,
      attributes: categoryAttributes.flatMap((a) => {
        const draft = values.attributes[a.id];
        if (!isDraftFilled(a, draft)) return [];
        return [{ attributeId: a.id, text: draft.text, optionIds: draft.optionIds, bool: draft.bool }];
      }),
      imageIds: values.images.map((i) => i.id),
      status,
      publishedAt: values.publishedAt,
      metaTitle: values.metaTitle,
      metaDescription: values.metaDescription,
    };
    const id = await run(() => saveProduct(payload), { success: values.id ? "محصول ذخیره شد." : "محصول ساخته شد.", refresh: !!values.id });
    if (id === undefined) {
      // bring the first error into view
      requestAnimationFrame(() => document.querySelector("[aria-invalid=true], [role=alert]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    const next = { ...values, status, id };
    setValues(next);
    setSaved(JSON.stringify(next));
    if (!values.id) router.replace(`/admins/products/${id}`);
  }

  const optionError = (i: number, field: string) => errors[`options.${i}.${field}`];
  const firstOption = values.options[0];
  const preview = values.metaTitle || values.name || "عنوان محصول";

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
        back={{ href: "/admins/products", label: "محصولات" }}
        title={values.id ? values.name || "ویرایش محصول" : "محصول جدید"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={PRODUCT_STATUS[values.status].tone} dot>{PRODUCT_STATUS[values.status].label}</Badge>
            {dirty && <span className="text-[#9a5b00]">تغییرات ذخیره نشده است</span>}
          </span>
        }
        actions={
          <>
            {values.id && initial.status === "PUBLISHED" && (
              <Button asChild variant="ghost"><Link href={`/product/${initial.slug}`} target="_blank"><ExternalLink />مشاهده</Link></Button>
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
          <Card title="اطلاعات اصلی">
            <div className="space-y-4">
              <TextField label="نام محصول" required value={values.name} error={errors.name} maxLength={255} onChange={(v) => { set("name", v); if (!slugTouched) set("slug", toSlug(v)); }} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="نامک (نشانی صفحه)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} hint={<span dir="ltr">/product/{values.slug || "…"}</span>} onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
                <TextField label="کد کالا (SKU)" dir="ltr" value={values.sku} error={errors.sku} maxLength={100} onChange={(v) => set("sku", v)} />
              </div>
              <TextAreaField label="خلاصه" hint="یکی دو جمله که کنار دکمه‌ی خرید و در نتایج جست‌وجو دیده می‌شود." value={values.summary} error={errors.summary} maxLength={1000} onChange={(v) => set("summary", v)} />
            </div>
          </Card>

          <Card title="تصاویر" description="تصویر اول (ستاره‌دار) کاور محصول است؛ کاور، ترتیب و حذف هر تصویر از نوار زیر آن انجام می‌شود.">
            <GalleryField label="گالری محصول" value={values.images} error={errors.imageIds} onChange={(v) => set("images", v)} hint="تصاویر با پس‌زمینه‌ی شفاف یا سفید و نسبت مربع بهترین نتیجه را دارند." />
          </Card>

          <Card title="توضیحات کامل" description="متن معرفی محصول با تیتر، تصویر، جدول و پیوند." bodyClassName="p-3 sm:p-4">
            <RichEditor value={values.description} onChange={(v) => set("description", v)} error={errors.description} placeholder="درباره‌ی محصول، کاربرد، نگهداری و نکات خرید بنویسید…" />
          </Card>

          <Card
            title="قیمت و گزینه‌ها"
            description="هر گزینه قیمت جداگانه دارد، مثل وزن بسته یا نوع بسته‌بندی."
            actions={<Button type="button" size="sm" variant="outline" onClick={() => set("options", [...values.options, { key: key(), id: null, label: "", price: "", comparePrice: "", sku: "" }])} disabled={values.options.length >= 30}><Plus />گزینه</Button>}
          >
            <TextField className="mb-4 sm:max-w-xs" label="عنوان گزینه‌ها" placeholder="مثلاً وزن بسته" hint="در صفحه‌ی محصول بالای دکمه‌های انتخاب نمایش داده می‌شود." value={values.optionLabel} error={errors.optionLabel} maxLength={100} onChange={(v) => set("optionLabel", v)} />
            {errors.options && <p role="alert" className="mb-2 text-xs text-danger">{errors.options}</p>}
            <ol className="space-y-2.5">
              {values.options.map((option, i) => {
                const update = (patch: Partial<OptionRow>) => set("options", values.options.map((o) => (o.key === option.key ? { ...o, ...patch } : o)));
                const discount = option.comparePrice && option.price && Number(option.comparePrice) > Number(option.price) ? Math.round((1 - Number(option.price) / Number(option.comparePrice)) * 100) : 0;
                return (
                  <li key={option.key} className="rounded-xl border bg-mist/40 p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="grid size-6 place-items-center rounded-md bg-white text-[0.7rem] font-bold">{fa(i + 1)}</span>
                      {discount > 0 && <Badge tone="brand">{fa(discount)}٪ تخفیف</Badge>}
                      <span className="ms-auto flex gap-0.5">
                        <button type="button" onClick={() => set("options", move(values.options, i, i - 1))} disabled={i === 0} className="grid size-7 place-items-center rounded-md hover:bg-white disabled:opacity-30" aria-label="بالا بردن گزینه"><ArrowUp className="size-3.5" /></button>
                        <button type="button" onClick={() => set("options", move(values.options, i, i + 1))} disabled={i === values.options.length - 1} className="grid size-7 place-items-center rounded-md hover:bg-white disabled:opacity-30" aria-label="پایین بردن گزینه"><ArrowDown className="size-3.5" /></button>
                        <button type="button" onClick={() => set("options", values.options.filter((o) => o.key !== option.key))} disabled={values.options.length === 1} className="grid size-7 place-items-center rounded-md text-danger hover:bg-white disabled:opacity-30" aria-label="حذف گزینه"><Trash2 className="size-3.5" /></button>
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
                      <TextField label="عنوان" required value={option.label} error={optionError(i, "label")} maxLength={100} onChange={(v) => update({ label: v })} placeholder="مثلاً ۲۵۰ گرم" />
                      <NumberField label="قیمت فروش" required money value={option.price} error={optionError(i, "price")} onChange={(v) => update({ price: v })} />
                      <NumberField label="قیمت پیش از تخفیف" money value={option.comparePrice} error={optionError(i, "comparePrice")} onChange={(v) => update({ comparePrice: v })} />
                      <TextField label="کد گزینه" dir="ltr" value={option.sku} error={optionError(i, "sku")} maxLength={100} onChange={(v) => update({ sku: v })} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          <Card
            title="ویژگی‌های محصول"
            description={category ? `فیلدها از ویژگی‌های متصل به دسته‌ی «${category.name}» ساخته می‌شوند. دسته، نوع و برند خودکار به ابتدای جدول مشخصات اضافه می‌شوند.` : "پس از انتخاب دسته، ویژگی‌های آن دسته اینجا نمایش داده می‌شوند."}
            actions={
              categoryAttributes.length > 0 ? (
                <Badge tone={filledAttributes === categoryAttributes.length ? "success" : "neutral"}>{fa(filledAttributes)} از {fa(categoryAttributes.length)} تکمیل</Badge>
              ) : undefined
            }
          >
            {errors.attributes && <p role="alert" className="mb-3 text-xs text-danger">{errors.attributes}</p>}
            {!category ? (
              <p className="rounded-xl border border-dashed py-6 text-center text-xs text-muted-foreground">ابتدا از ستون کناری، دسته‌ی محصول را انتخاب کنید.</p>
            ) : categoryAttributes.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center">
                <SlidersHorizontal className="size-5 text-muted-foreground" aria-hidden="true" />
                <p className="text-xs text-muted-foreground">هنوز ویژگی‌ای به دسته‌ی «{category.name}» متصل نشده است.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button asChild size="sm" variant="outline"><Link href="/admins/categories" target="_blank">اتصال ویژگی به دسته</Link></Button>
                  <Button asChild size="sm" variant="ghost"><Link href="/admins/attributes" target="_blank">ساخت ویژگی</Link></Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                {categoryAttributes.map((attribute) => (
                  <div key={attribute.id} className={attribute.type === "SELECT" ? "sm:col-span-2" : undefined}>
                    <AttributeField
                      attribute={attribute}
                      value={values.attributes[attribute.id]}
                      error={errors[`attributes.${attribute.id}`]}
                      onChange={(draft) => setValues((cur) => ({ ...cur, attributes: { ...cur.attributes, [attribute.id]: draft } }))}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="سئو" description="اگر خالی بماند، از نام و خلاصه‌ی محصول استفاده می‌شود.">
            <div className="space-y-4">
              <TextField label="عنوان صفحه" value={values.metaTitle} error={errors.metaTitle} maxLength={255} hint={`${fa(values.metaTitle.length)} نویسه · پیشنهاد: کمتر از ۶۰`} onChange={(v) => set("metaTitle", v)} />
              <TextAreaField label="توضیح متا" value={values.metaDescription} error={errors.metaDescription} maxLength={500} hint={`${fa(values.metaDescription.length)} نویسه · پیشنهاد: ۱۲۰ تا ۱۶۰`} onChange={(v) => set("metaDescription", v)} />
              <div className="rounded-xl border bg-mist/40 p-4" aria-label="پیش‌نمایش در نتایج جست‌وجو">
                <p className="text-[0.7rem] text-muted-foreground" dir="ltr">example.com › product › {values.slug || "…"}</p>
                <p className="mt-0.5 line-clamp-1 text-[0.95rem] text-[#1a0dab]">{preview}</p>
                <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">{values.metaDescription || values.summary || "توضیحی برای نمایش در نتایج جست‌وجو وارد نشده است."}</p>
              </div>
            </div>
          </Card>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-20">
          <Card title="انتشار">
            <div className="space-y-3">
              <SelectField label="وضعیت" value={values.status} onChange={(v) => set("status", v as ProductFormValues["status"])} options={[{ value: "DRAFT", label: "پیش‌نویس (دیده نمی‌شود)" }, { value: "PUBLISHED", label: "منتشرشده" }, { value: "ARCHIVED", label: "بایگانی (دیده نمی‌شود)" }]} />
              <DateTimeField label="زمان انتشار" value={values.publishedAt} error={errors.publishedAt} onChange={(v) => set("publishedAt", v)} hint="برای انتشار زمان‌بندی‌شده، زمانی در آینده انتخاب کنید." />
            </div>
          </Card>

          <Card title="دسته‌بندی">
            <div className="space-y-3">
              <SelectField label="دسته" required value={values.categoryId} error={errors.categoryId} placeholder="انتخاب دسته…" options={categories.map((c) => ({ value: String(c.id), label: c.name }))} onChange={(v) => setValues((cur) => ({ ...cur, categoryId: v, productTypeId: "" }))} />
              <SelectField label="نوع" value={values.productTypeId} error={errors.productTypeId} placeholder={types.length ? "بدون نوع" : "این دسته نوعی ندارد"} options={types.map((t) => ({ value: String(t.id), label: t.name }))} onChange={(v) => set("productTypeId", v)} hint="انواع هر دسته در بخش دسته‌بندی‌ها تعریف می‌شوند." />
              <SelectField label="برند" value={values.brandId} error={errors.brandId} placeholder="بدون برند" options={brands.map((b) => ({ value: String(b.id), label: b.name }))} onChange={(v) => set("brandId", v)} />
            </div>
          </Card>

          <Card title="انبار">
            <NumberField label="موجودی" required value={values.stock} error={errors.stock} suffix="عدد" onChange={(v) => set("stock", v)} hint="با هر سفارش پرداخت‌شده خودکار کم می‌شود." />
          </Card>

          <Card title="فروش ویژه">
            <div className="space-y-3">
              <SwitchField label="تخفیف لحظه‌ای" description="در بخش تخفیف‌های لحظه‌ای صفحه‌ی اصلی نمایش داده می‌شود." checked={values.isFlash} onChange={(v) => set("isFlash", v)} />
              {values.isFlash && <DateTimeField label="پایان تخفیف" defaultTime={{ hour: 23, minute: 59 }} value={values.flashEndsAt} error={errors.flashEndsAt} onChange={(v) => set("flashEndsAt", v)} hint="خالی یعنی تا وقتی خاموشش کنید." />}
              <div className="grid grid-cols-2 gap-2">
                <NumberField label="عمده از" suffix="عدد" value={values.bulkMin} error={errors.bulkMin} onChange={(v) => set("bulkMin", v)} />
                <NumberField label="تخفیف عمده" suffix="٪" value={values.bulkPercent} error={errors.bulkPercent} onChange={(v) => set("bulkPercent", v)} />
              </div>
              {values.bulkMin && values.bulkPercent && firstOption?.price ? (
                <p className="text-[0.7rem] leading-5 text-muted-foreground">با خرید {fa(Number(values.bulkMin))} عدد از «{firstOption.label}»، قیمت هر عدد {toman(Math.round((Number(firstOption.price) * (1 - Number(values.bulkPercent) / 100)) / 1000) * 1000)} می‌شود.</p>
              ) : null}
            </div>
          </Card>

          <Card title="نکات کلیدی">
            <TagListField label="نکات کنار دکمه‌ی خرید" values={values.features} onChange={(v) => set("features", v)} max={12} error={errors.features} hint="جمله‌های کوتاهی که کنار دکمه‌ی خرید با تیک نمایش داده می‌شوند. فیلترهای فروشگاه از «ویژگی‌های محصول» ساخته می‌شوند." />
          </Card>
        </aside>
      </div>
    </form>
  );
}
