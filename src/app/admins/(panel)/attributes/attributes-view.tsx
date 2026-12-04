"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Info, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { cn } from "cn";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { TYPE_ICONS, TypeBadge } from "@/components/admin/attribute-type";
import { useConfirm } from "@/components/admin/confirm";
import { NumberField, SwitchField, TextAreaField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { RowActions } from "@/components/admin/row-actions";
import { FilterSelect, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { ATTRIBUTE_TYPE_META, ATTRIBUTE_TYPES, type AttributeType } from "@/lib/attributes";
import { fa } from "@/lib/format";
import { toSlug } from "@/lib/validation";
import { deleteAttribute, saveAttribute, updateAttributeFlag } from "./actions";

export interface AttributeOptionRow {
  id: number;
  value: string;
  products: number;
}

export interface AttributeRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  type: AttributeType;
  unit: string;
  isMultiple: boolean;
  isRequired: boolean;
  isFilterable: boolean;
  sortOrder: number;
  options: AttributeOptionRow[];
  categories: { id: number; name: string }[];
  /** Products that have a value */
  products: number;
}

/* ─── options editor ────────────────────────────────────── */

interface OptionDraft {
  key: string;
  id: number | null;
  value: string;
  products: number;
}

const draftKey = () => Math.random().toString(36).slice(2);

function OptionsEditor({ options, onChange, errors }: { options: OptionDraft[]; onChange: (next: OptionDraft[]) => void; errors: Record<string, string> }) {
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");

  function add(values: string[]) {
    const known = new Set(options.map((o) => o.value.trim().toLowerCase()));
    const fresh: OptionDraft[] = [];
    for (const raw of values) {
      const value = raw.trim().slice(0, 100);
      if (!value || known.has(value.toLowerCase())) continue;
      known.add(value.toLowerCase());
      fresh.push({ key: draftKey(), id: null, value, products: 0 });
    }
    if (values.length && !fresh.length) setNote("این گزینه در فهرست وجود دارد.");
    else setNote("");
    if (fresh.length) onChange([...options, ...fresh].slice(0, 200));
    setDraft("");
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= options.length) return;
    const next = [...options];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="rounded-xl border bg-mist/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold">گزینه‌ها <span className="text-brand" aria-hidden="true">*</span></p>
        <span className="text-[0.7rem] text-muted-foreground">{fa(options.length)} گزینه</span>
      </div>
      {options.length > 0 ? (
        <ol className="mb-2 max-h-72 space-y-1.5 overflow-y-auto pe-1">
          {options.map((option, i) => {
            const error = errors[`options.${i}.value`];
            return (
              <li key={option.key}>
                <div className="flex items-center gap-1.5 rounded-xl border bg-white p-1 ps-2.5">
                  <span className="w-5 shrink-0 text-center text-[0.7rem] text-muted-foreground tabular-nums">{fa(i + 1)}</span>
                  <Input
                    value={option.value}
                    maxLength={100}
                    aria-label={`گزینه‌ی ${fa(i + 1)}`}
                    aria-invalid={!!error}
                    onChange={(e) => onChange(options.map((o) => (o.key === option.key ? { ...o, value: e.target.value } : o)))}
                    className="h-8 flex-1 rounded-lg border-transparent text-[0.8125rem] shadow-none hover:border-input focus-visible:border-ring"
                  />
                  {option.products > 0 && <span className="shrink-0 text-[0.65rem] text-muted-foreground">{fa(option.products)} محصول</span>}
                  <span className="flex shrink-0">
                    <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="بالا بردن گزینه" className="grid size-7 place-items-center rounded-md hover:bg-mist disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                    <button type="button" onClick={() => move(i, i + 1)} disabled={i === options.length - 1} aria-label="پایین بردن گزینه" className="grid size-7 place-items-center rounded-md hover:bg-mist disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                    <button type="button" onClick={() => onChange(options.filter((o) => o.key !== option.key))} aria-label={`حذف گزینه‌ی ${option.value}`} className="grid size-7 place-items-center rounded-md text-danger hover:bg-danger/10"><Trash2 className="size-3.5" /></button>
                  </span>
                </div>
                {error && <p role="alert" className="mt-0.5 ps-8 text-[0.7rem] text-danger">{error}</p>}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mb-2 rounded-lg border border-dashed bg-white py-4 text-center text-[0.7rem] text-muted-foreground">هنوز گزینه‌ای ساخته نشده است.</p>
      )}
      <div className="flex gap-2">
        <Input
          value={draft}
          maxLength={100}
          placeholder="گزینه‌ی جدید، مثلاً استیل"
          aria-label="گزینه‌ی جدید"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add([draft]);
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (/[\n\r]/.test(text)) {
              e.preventDefault();
              add(text.split(/[\n\r]+/));
            }
          }}
          className="h-9 flex-1 rounded-lg bg-white text-[0.8125rem]"
        />
        <Button type="button" size="sm" variant="outline" className="h-9" onClick={() => add([draft])} disabled={!draft.trim()}><Plus />افزودن</Button>
      </div>
      {errors.options ? (
        <p role="alert" className="mt-1.5 text-xs text-danger">{errors.options}</p>
      ) : (
        <p className="mt-1.5 text-[0.7rem] leading-5 text-muted-foreground">{note || "Enter بزنید تا اضافه شود. برای افزودن چند گزینه با هم، فهرستی چندخطی را جای‌گذاری کنید."}</p>
      )}
    </div>
  );
}

/* ─── dialog ────────────────────────────────────────────── */

function AttributeDialog({ attribute, categories, open, onClose }: { attribute: AttributeRow | null; categories: { id: number; name: string }[]; open: boolean; onClose: () => void }) {
  const confirm = useConfirm();
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues({
    name: attribute?.name ?? "",
    slug: attribute?.slug ?? "",
    description: attribute?.description ?? "",
    type: attribute?.type ?? ("TEXT" as AttributeType),
    unit: attribute?.unit ?? "",
    isMultiple: attribute?.isMultiple ?? true,
    isRequired: attribute?.isRequired ?? false,
    isFilterable: attribute?.isFilterable ?? false,
    sortOrder: String(attribute?.sortOrder ?? 0),
    options: (attribute?.options ?? []).map((o): OptionDraft => ({ key: String(o.id), id: o.id, value: o.value, products: o.products })),
    categoryIds: attribute?.categories.map((c) => c.id) ?? [],
  });
  const [slugTouched, setSlugTouched] = useState(!!attribute);

  const typeChanged = !!attribute && attribute.type !== values.type;
  const hasValues = !!attribute && attribute.products > 0;

  async function submit() {
    const warnings: string[] = [];
    const kept = new Set(values.options.map((o) => o.id));
    const removedOptions = values.type === "SELECT" ? (attribute?.options ?? []).filter((o) => !kept.has(o.id) && o.products > 0) : [];
    if (removedOptions.length) warnings.push(`گزینه‌های ${removedOptions.map((o) => `«${o.value}»`).join("، ")} از ${fa(removedOptions.reduce((s, o) => s + o.products, 0))} محصول برداشته می‌شوند.`);
    const removedCategories = (attribute?.categories ?? []).filter((c) => !values.categoryIds.includes(c.id));
    if (removedCategories.length && hasValues) warnings.push(`مقدار این ویژگی در محصولات دسته‌های ${removedCategories.map((c) => `«${c.name}»`).join("، ")} پاک می‌شود.`);
    if (typeChanged && hasValues) warnings.push(`مقدار ${fa(attribute!.products)} محصول به نوع «${ATTRIBUTE_TYPE_META[values.type].label}» تبدیل می‌شود و مقدارهایی که قابل تبدیل نباشند حذف می‌شوند.`);
    if (warnings.length) {
      const ok = await confirm({
        title: "تغییراتی که روی محصولات اثر دارد",
        description: <ul className="list-disc space-y-1 ps-4">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>,
        confirmLabel: "ذخیره",
        tone: "default",
      });
      if (!ok) return;
    }

    await run(
      () =>
        saveAttribute({
          id: attribute?.id,
          name: values.name,
          slug: values.slug,
          description: values.description,
          type: values.type,
          unit: values.unit,
          isMultiple: values.isMultiple,
          isRequired: values.isRequired,
          isFilterable: values.isFilterable,
          sortOrder: Number(values.sortOrder) || 0,
          options: values.type === "SELECT" ? values.options.map((o) => ({ id: o.id, value: o.value })) : [],
          categoryIds: values.categoryIds,
        }),
      {
        success: attribute ? "ویژگی ذخیره شد." : "ویژگی ساخته شد.",
        onSuccess: (result) => {
          if (result.conversion?.dropped) toast.warning(`${fa(result.conversion.converted)} مقدار تبدیل شد و ${fa(result.conversion.dropped)} مقدار که با نوع جدید سازگار نبود حذف شد.`, { duration: 8000 });
          onClose();
        },
      },
    );
  }

  const allSelected = values.categoryIds.length === categories.length;

  return (
    <FormDialog open={open} onOpenChange={(o) => !o && onClose()} title={attribute ? `ویرایش ویژگی «${attribute.name}»` : "ویژگی جدید"} description="ویژگی یک بار ساخته می‌شود و به دسته‌بندی‌ها متصل می‌شود؛ هر محصول مقدار خودش را دارد." pending={pending} onSubmit={submit} size="lg">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="عنوان ویژگی" required value={values.name} error={errors.name} maxLength={100} placeholder="مثلاً جنس بدنه" onChange={(v) => { set("name", v); if (!slugTouched) set("slug", toSlug(v)); }} />
        <TextField label="نامک (در نشانی فیلتر)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} hint={<span dir="ltr">/shop?{values.slug || "…"}=…</span>} onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
      </div>
      <TextAreaField label="توضیحات" rows={2} value={values.description} error={errors.description} maxLength={500} placeholder="راهنمای کوتاه برای کسی که مقدار را وارد می‌کند." hint="زیر فیلد در فرم محصول نمایش داده می‌شود." onChange={(v) => set("description", v)} />

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold">نوع مقدار دریافتی <span className="text-brand" aria-hidden="true">*</span></legend>
        <div role="radiogroup" aria-label="نوع مقدار" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ATTRIBUTE_TYPES.map((type) => {
            const Icon = TYPE_ICONS[type];
            const active = values.type === type;
            return (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set("type", type)}
                className={cn("flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-colors", active ? "border-brand bg-accent/50 ring-2 ring-brand/30" : "bg-white hover:bg-mist")}
              >
                <Icon className={cn("size-4.5", active ? "text-brand" : "text-muted-foreground")} aria-hidden="true" />
                <span className="text-[0.8125rem] font-semibold">{ATTRIBUTE_TYPE_META[type].label}</span>
                <span className="text-[0.65rem] leading-4 text-muted-foreground">{ATTRIBUTE_TYPE_META[type].hint}</span>
              </button>
            );
          })}
        </div>
        {errors.type && <p role="alert" className="mt-1 text-xs text-danger">{errors.type}</p>}
        {typeChanged && hasValues && (
          <p className="mt-2 flex gap-2 rounded-xl bg-[#fff3dc] px-3 py-2 text-[0.7rem] leading-5 text-[#9a5b00]">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {fa(attribute!.products)} محصول برای این ویژگی مقدار دارند. با ذخیره، مقدارها به نوع جدید تبدیل می‌شوند{values.type === "SELECT" ? " و گزینه‌های لازم خودکار ساخته می‌شوند" : ""}؛ مقدارهایی که قابل تبدیل نباشند حذف می‌شوند.
          </p>
        )}
      </fieldset>

      {values.type === "NUMBER" && <TextField label="واحد" className="sm:w-1/2" value={values.unit} error={errors.unit} maxLength={30} placeholder="مثلاً سانتی‌متر" hint="بعد از عدد در صفحه‌ی محصول نمایش داده می‌شود." onChange={(v) => set("unit", v)} />}

      {values.type === "SELECT" && (
        <div className="space-y-3">
          <OptionsEditor options={values.options} onChange={(v) => set("options", v)} errors={errors} />
          <SwitchField label="انتخاب چند گزینه" description="هر محصول می‌تواند چند گزینه داشته باشد، مثلاً چند طعم. خاموش یعنی فقط یک گزینه." checked={values.isMultiple} onChange={(v) => set("isMultiple", v)} />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <SwitchField label="الزامی" description="محصولِ دسته‌های متصل بدون این مقدار ذخیره نمی‌شود." checked={values.isRequired} onChange={(v) => set("isRequired", v)} />
        <SwitchField label="فیلتر فروشگاه" description="در ستون فیلترهای صفحه‌ی فروشگاه نمایش داده می‌شود." checked={values.isFilterable} onChange={(v) => set("isFilterable", v)} />
      </div>

      <fieldset>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <legend className="text-xs font-semibold">دسته‌بندی‌های متصل</legend>
          {categories.length > 0 && (
            <button type="button" className="text-[0.7rem] font-semibold text-brand hover:underline" onClick={() => set("categoryIds", allSelected ? [] : categories.map((c) => c.id))}>
              {allSelected ? "برداشتن همه" : "انتخاب همه"}
            </button>
          )}
        </div>
        {categories.length ? (
          <div className="flex flex-wrap gap-1.5">
            {categories.map((category) => {
              const active = values.categoryIds.includes(category.id);
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set("categoryIds", active ? values.categoryIds.filter((id) => id !== category.id) : [...values.categoryIds, category.id])}
                  className={cn("h-8 rounded-lg border px-3 text-xs transition-colors", active ? "border-carbon bg-carbon text-white" : "bg-white hover:bg-mist")}
                >
                  {category.name}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">هنوز دسته‌بندی‌ای ساخته نشده است.</p>
        )}
        <p className="mt-1.5 text-[0.7rem] text-muted-foreground">ترتیب ویژگی‌ها در هر دسته از بخش دسته‌بندی‌ها تنظیم می‌شود.</p>
      </fieldset>

      <NumberField label="ترتیب پیش‌فرض" className="sm:w-1/2" value={values.sortOrder} onChange={(v) => set("sortOrder", v)} hint="عدد کمتر، جلوتر در فهرست ویژگی‌ها." />
    </FormDialog>
  );
}

/* ─── page ──────────────────────────────────────────────── */

export function AttributesView({ rows, categories, filtered }: { rows: AttributeRow[]; categories: { id: number; name: string }[]; filtered: boolean }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<AttributeRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (attribute: AttributeRow | null) => {
    setEditing(attribute);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(attribute: AttributeRow) {
    const parts = [
      attribute.categories.length ? `از ${fa(attribute.categories.length)} دسته‌بندی جدا می‌شود` : "",
      attribute.products ? `مقدار آن در ${fa(attribute.products)} محصول پاک می‌شود` : "",
    ].filter(Boolean);
    const ok = await confirm({ title: `حذف ویژگی «${attribute.name}»`, description: parts.length ? `این ویژگی ${parts.join(" و ")}.` : "این ویژگی برای همیشه حذف می‌شود.", confirmLabel: "حذف ویژگی" });
    if (ok) await run(() => deleteAttribute({ id: attribute.id }), { success: "ویژگی حذف شد." });
  }

  return (
    <>
      <PageHeader
        title="ویژگی‌های محصول"
        description="فیلدهایی مثل جنس، ارتفاع یا طعم را یک بار بسازید، به دسته‌بندی‌ها متصل کنید و برای هر محصول مقدار بدهید."
        actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />ویژگی جدید</Button>}
      />
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar>
          <SearchBox placeholder="جست‌وجوی ویژگی یا گزینه…" />
          <FilterSelect param="type" label="همه‌ی نوع‌ها" options={ATTRIBUTE_TYPES.map((t) => ({ value: t, label: ATTRIBUTE_TYPE_META[t].label }))} />
        </Toolbar>
        {rows.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title={filtered ? "ویژگی‌ای پیدا نشد" : "هنوز ویژگی‌ای ساخته نشده است"}
            text={filtered ? "عبارت جست‌وجو یا فیلتر را تغییر دهید." : "مثلاً «جنس» را از نوع انتخابی با گزینه‌های استیل و چوب بسازید و به دسته‌ی قلیان متصل کنید."}
            action={!filtered && <Button variant="outline" onClick={() => openDialog(null)}><Plus />ویژگی جدید</Button>}
          />
        ) : (
          <Table>
            <thead>
              <tr><Th>ویژگی</Th><Th>نوع مقدار</Th><Th>گزینه‌ها</Th><Th>دسته‌بندی‌ها</Th><Th>محصولات</Th><Th>فیلتر</Th><Th>الزامی</Th><Th className="w-24"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((attribute) => (
                <Tr key={attribute.id}>
                  <Td className="min-w-48">
                    <button type="button" onClick={() => openDialog(attribute)} className="block text-start">
                      <span className="block font-semibold hover:text-brand">{attribute.name}</span>
                      {attribute.description && <span className="line-clamp-1 max-w-64 text-[0.7rem] text-muted-foreground">{attribute.description}</span>}
                    </button>
                  </Td>
                  <Td><TypeBadge type={attribute.type} unit={attribute.unit} isMultiple={attribute.isMultiple} /></Td>
                  <Td className="max-w-64">
                    {attribute.type === "SELECT" ? (
                      <span className="flex flex-wrap gap-1">
                        {attribute.options.slice(0, 4).map((o) => <span key={o.id} className="rounded-md bg-mist px-1.5 py-0.5 text-[0.7rem]">{o.value}</span>)}
                        {attribute.options.length > 4 && <span className="text-[0.7rem] text-muted-foreground">و {fa(attribute.options.length - 4)} گزینه‌ی دیگر</span>}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </Td>
                  <Td className="max-w-64">
                    {attribute.categories.length ? (
                      <span className="flex flex-wrap gap-1">
                        {attribute.categories.slice(0, 3).map((c) => <Badge key={c.id} tone="info">{c.name}</Badge>)}
                        {attribute.categories.length > 3 && <span className="text-[0.7rem] text-muted-foreground">+{fa(attribute.categories.length - 3)}</span>}
                      </span>
                    ) : (
                      <button type="button" onClick={() => openDialog(attribute)} className="text-[0.7rem] text-[#9a5b00] hover:underline">به دسته‌ای متصل نیست</button>
                    )}
                  </Td>
                  <Td>{fa(attribute.products)}</Td>
                  <Td>
                    <Switch checked={attribute.isFilterable} aria-label={`فیلتر بودن ${attribute.name}`} onCheckedChange={(value) => run(() => updateAttributeFlag({ id: attribute.id, flag: "isFilterable", value }), { success: value ? "در فیلترهای فروشگاه نمایش داده می‌شود." : "از فیلترهای فروشگاه برداشته شد." })} />
                  </Td>
                  <Td>
                    <Switch checked={attribute.isRequired} aria-label={`الزامی بودن ${attribute.name}`} onCheckedChange={(value) => run(() => updateAttributeFlag({ id: attribute.id, flag: "isRequired", value }), { success: value ? "ویژگی الزامی شد." : "ویژگی اختیاری شد." })} />
                  </Td>
                  <Td><RowActions onEdit={() => openDialog(attribute)} onDelete={() => remove(attribute)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {rows.length > 0 && <p className="border-t px-5 py-3 text-xs text-muted-foreground">{fa(rows.length)} ویژگی</p>}
      </div>
      <AttributeDialog key={key} attribute={editing} categories={categories} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
