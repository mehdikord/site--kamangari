"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, FolderTree, ListTree, Plus, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { TYPE_ICONS, TypeBadge } from "@/components/admin/attribute-type";
import { useConfirm } from "@/components/admin/confirm";
import { ColorField, NumberField, SwitchField, TextAreaField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { ImageField } from "@/components/admin/media/media-picker";
import { IconAction, RowActions } from "@/components/admin/row-actions";
import { SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { CATEGORY_ICONS, CategoryIcon, type CategoryIconKey } from "@/components/brand/category-icon";
import type { AttributeType } from "@/lib/attributes";
import { fa } from "@/lib/format";
import type { MediaItem } from "@/lib/media";
import { toSlug } from "@/lib/validation";
import { deleteCategory, deleteProductType, reorderProductTypes, saveCategory, saveProductType, setCategoryAttributes, toggleCategory } from "./actions";

export interface CategoryTypeRow {
  id: number;
  name: string;
  products: number;
}

export interface CategoryRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  tint: string;
  ink: string;
  isTobacco: boolean;
  isActive: boolean;
  sortOrder: number;
  metaTitle: string;
  metaDescription: string;
  image: MediaItem | null;
  products: number;
  types: CategoryTypeRow[];
  /** Attached attributes in display order; `values` counts this category's products that have a value */
  attributes: { id: number; values: number }[];
}

export interface CategoryAttributeOption {
  id: number;
  name: string;
  description: string;
  type: AttributeType;
  unit: string;
  isMultiple: boolean;
}

function IconTile({ icon, tint, ink, className }: { icon: string; tint: string; ink: string; className?: string }) {
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", className)} style={{ backgroundColor: tint, color: ink }}>
      <CategoryIcon icon={icon} className="size-[1.15rem]" />
    </span>
  );
}

const EMPTY = { name: "", slug: "", description: "", icon: "grid", tint: "#f1f2f4", ink: "#15171c", isTobacco: false, isActive: true, sortOrder: "0", metaTitle: "", metaDescription: "", image: null as MediaItem | null };

function CategoryDialog({ category, open, onClose }: { category: CategoryRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(category ? { ...category, icon: category.icon || "grid", sortOrder: String(category.sortOrder) } : EMPTY);
  const [slugTouched, setSlugTouched] = useState(!!category);

  const submit = () =>
    run(
      () =>
        saveCategory({
          id: category?.id,
          name: values.name,
          slug: values.slug,
          description: values.description,
          icon: values.icon as CategoryIconKey,
          tint: values.tint,
          ink: values.ink,
          isTobacco: values.isTobacco,
          isActive: values.isActive,
          imageId: values.image?.id ?? null,
          sortOrder: Number(values.sortOrder) || 0,
          metaTitle: values.metaTitle,
          metaDescription: values.metaDescription,
        }),
      { success: category ? "دسته ذخیره شد." : "دسته اضافه شد.", onSuccess: onClose },
    );

  return (
    <FormDialog open={open} onOpenChange={(o) => !o && onClose()} title={category ? `ویرایش دسته‌ی «${category.name}»` : "دسته‌ی جدید"} pending={pending} onSubmit={submit} size="lg">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <div className="space-y-4">
          <TextField label="نام دسته" required value={values.name} error={errors.name} maxLength={100} onChange={(v) => { set("name", v); if (!slugTouched) set("slug", toSlug(v)); }} />
          <TextField label="نامک (slug)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} hint={`/shop?category=${values.slug || "…"}`} onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
          <TextField label="توضیح کوتاه" value={values.description} error={errors.description} maxLength={255} placeholder="مثلاً استیل، آلومینیوم و چوب" onChange={(v) => set("description", v)} />
        </div>
        <ImageField label="تصویر دسته" value={values.image} onChange={(v) => set("image", v)} aspect="aspect-square" />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold">آیکون</legend>
        <div role="radiogroup" aria-label="آیکون دسته" className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
          {(Object.keys(CATEGORY_ICONS) as CategoryIconKey[]).map((key) => {
            const { icon: Icon, label } = CATEGORY_ICONS[key];
            const active = values.icon === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={label}
                title={label}
                onClick={() => set("icon", key)}
                className={cn("grid aspect-square place-items-center rounded-xl border transition-colors", active ? "border-transparent ring-2 ring-brand" : "bg-white text-muted-foreground hover:bg-mist hover:text-foreground")}
                style={active ? { backgroundColor: values.tint, color: values.ink } : undefined}
              >
                <Icon className="size-4.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>
        {errors.icon && <p role="alert" className="mt-1 text-xs text-danger">{errors.icon}</p>}
      </fieldset>

      <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <ColorField label="رنگ پس‌زمینه" value={values.tint} error={errors.tint} onChange={(v) => set("tint", v)} />
        <ColorField label="رنگ آیکون" value={values.ink} error={errors.ink} onChange={(v) => set("ink", v)} />
        <div className="flex h-10 items-center gap-2 rounded-xl border bg-white ps-1 pe-3" aria-label="پیش‌نمایش">
          <IconTile icon={values.icon} tint={values.tint} ink={values.ink} className="size-8" />
          <span className="text-xs font-semibold" style={{ color: values.ink }}>{values.name || "پیش‌نمایش"}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <SwitchField label="محصولات دخانی" description="هشدار سلامت و محدودیت سنی روی محصولات این دسته نمایش داده می‌شود." checked={values.isTobacco} onChange={(v) => set("isTobacco", v)} />
        <SwitchField label="فعال" description="دسته‌ی غیرفعال در منو و فروشگاه دیده نمی‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
      </div>
      <NumberField label="ترتیب نمایش" value={values.sortOrder} onChange={(v) => set("sortOrder", v)} hint="عدد کمتر، جلوتر." className="sm:w-1/2" />

      <details className="group rounded-xl border bg-mist/30 px-3.5 py-2.5 open:pb-4">
        <summary className="cursor-pointer text-xs font-semibold select-none">سئو (اختیاری)</summary>
        <div className="mt-3 space-y-3">
          <TextField label="عنوان صفحه" value={values.metaTitle} error={errors.metaTitle} maxLength={255} onChange={(v) => set("metaTitle", v)} hint="اگر خالی بماند، از نام دسته استفاده می‌شود." />
          <TextAreaField label="توضیح متا" value={values.metaDescription} error={errors.metaDescription} maxLength={500} rows={2} onChange={(v) => set("metaDescription", v)} />
        </div>
      </details>
    </FormDialog>
  );
}

function TypeItem({ type, index, count, onMove, onDelete, onRename, busy }: { type: CategoryTypeRow; index: number; count: number; onMove: (dir: -1 | 1) => void; onDelete: () => void; onRename: (name: string) => void; busy: boolean }) {
  const [draft, setDraft] = useState(type.name);
  const commit = () => {
    const name = draft.trim();
    if (!name) setDraft(type.name);
    else if (name !== type.name) onRename(name);
  };
  return (
    <li className="flex items-center gap-2 rounded-xl border bg-white p-1.5 ps-3">
      <span className="w-5 text-center text-xs text-muted-foreground tabular-nums">{fa(index + 1)}</span>
      <Input
        value={draft}
        aria-label={`نام نوع ${type.name}`}
        maxLength={100}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") setDraft(type.name);
        }}
        className="h-8 flex-1 rounded-lg border-transparent text-[0.8125rem] shadow-none hover:border-input focus-visible:border-ring"
      />
      <span className="shrink-0 text-[0.7rem] text-muted-foreground">{type.products ? `${fa(type.products)} محصول` : "بدون محصول"}</span>
      <div className="flex shrink-0">
        <IconAction label="بالا" icon={ArrowUp} disabled={busy || index === 0} onClick={() => onMove(-1)} />
        <IconAction label="پایین" icon={ArrowDown} disabled={busy || index === count - 1} onClick={() => onMove(1)} />
        <IconAction label="حذف" icon={Trash2} tone="danger" disabled={busy} onClick={onDelete} />
      </div>
    </li>
  );
}

function TypesDialog({ category, open, onClose }: { category: CategoryRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors, setErrors } = useAction();
  const confirm = useConfirm();
  const [draft, setDraft] = useState("");
  if (!category) return null;
  const types = category.types;

  const add = () => {
    if (!draft.trim()) return setErrors({ name: "نام نوع را وارد کنید." });
    return run(() => saveProductType({ categoryId: category.id, name: draft }), { success: "نوع اضافه شد.", onSuccess: () => setDraft("") });
  };

  const move = (index: number, dir: -1 | 1) => {
    const ids = types.map((t) => t.id);
    [ids[index], ids[index + dir]] = [ids[index + dir], ids[index]];
    return run(() => reorderProductTypes({ categoryId: category.id, ids }), { success: false });
  };

  async function remove(type: CategoryTypeRow) {
    const ok = await confirm({
      title: `حذف نوع «${type.name}»`,
      description: type.products ? `${fa(type.products)} محصول از این نوع است. محصولات حذف نمی‌شوند و فقط بدون نوع می‌مانند.` : "این نوع حذف می‌شود.",
      confirmLabel: "حذف نوع",
    });
    if (ok) await run(() => deleteProductType({ id: type.id }), { success: "نوع حذف شد." });
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`انواع محصول در «${category.name}»`}
      description="نوع، زیرگروه محصول است و در فیلترهای فروشگاه و فرم محصول استفاده می‌شود."
      pending={pending}
      onSubmit={add}
      submitLabel="افزودن نوع"
      cancelLabel="بستن"
    >
      <TextField label="نوع جدید" value={draft} error={errors.name} maxLength={100} placeholder="مثلاً قلیان چوبی" onChange={(v) => { setDraft(v); if (errors.name) setErrors({}); }} hint="بنویسید و Enter بزنید." />
      {types.length === 0 ? (
        <p className="rounded-xl border border-dashed py-8 text-center text-xs text-muted-foreground">هنوز نوعی برای این دسته تعریف نشده است.</p>
      ) : (
        <ol className="space-y-1.5">
          {types.map((type, index) => (
            <TypeItem
              key={`${type.id}-${type.name}`}
              type={type}
              index={index}
              count={types.length}
              busy={pending}
              onMove={(dir) => move(index, dir)}
              onDelete={() => remove(type)}
              onRename={(name) => run(() => saveProductType({ id: type.id, categoryId: category.id, name }), { success: "نام نوع ذخیره شد." })}
            />
          ))}
        </ol>
      )}
    </FormDialog>
  );
}

function AttributesDialog({ category, attributes, open, onClose }: { category: CategoryRow | null; attributes: CategoryAttributeOption[]; open: boolean; onClose: () => void }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const [ids, setIds] = useState(() => category?.attributes.map((a) => a.id) ?? []);
  const [find, setFind] = useState("");
  if (!category) return null;

  const byId = new Map(attributes.map((a) => [a.id, a]));
  const attached = ids.map((id) => byId.get(id)).filter((a): a is CategoryAttributeOption => !!a);
  const term = find.trim();
  const available = attributes.filter((a) => !ids.includes(a.id) && (!term || a.name.includes(term) || a.description.includes(term)));
  const valuesOf = (id: number) => category.attributes.find((a) => a.id === id)?.values ?? 0;

  const move = (index: number, dir: -1 | 1) => {
    const next = [...ids];
    [next[index], next[index + dir]] = [next[index + dir], next[index]];
    setIds(next);
  };

  async function save() {
    const lost = category!.attributes.filter((a) => !ids.includes(a.id) && a.values > 0);
    if (lost.length) {
      const ok = await confirm({
        title: "پاک شدن مقدار محصولات",
        description: `با جدا کردن ${lost.map((a) => `«${byId.get(a.id)?.name}»`).join("، ")}، مقدار این ویژگی‌ها در ${fa(lost.reduce((s, a) => s + a.values, 0))} مورد از محصولات این دسته پاک می‌شود.`,
        confirmLabel: "جدا کن و ذخیره",
      });
      if (!ok) return;
    }
    await run(() => setCategoryAttributes({ categoryId: category!.id, ids }), { success: "ویژگی‌های دسته ذخیره شد.", onSuccess: onClose });
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`ویژگی‌های دسته‌ی «${category.name}»`}
      description="این ویژگی‌ها در فرم محصولات این دسته نمایش داده می‌شوند و هر محصول مقدار خودش را می‌گیرد."
      pending={pending}
      onSubmit={save}
      size="lg"
      footerStart={<Link href="/admins/attributes" className="text-xs font-semibold text-brand hover:underline">مدیریت ویژگی‌ها</Link>}
    >
      <section aria-labelledby="attached-title">
        <div className="mb-2 flex items-center justify-between">
          <h3 id="attached-title" className="text-xs font-semibold">ویژگی‌های متصل</h3>
          <span className="text-[0.7rem] text-muted-foreground">{fa(attached.length)} ویژگی · ترتیب همین فهرست در صفحه‌ی محصول</span>
        </div>
        {attached.length === 0 ? (
          <p className="rounded-xl border border-dashed py-6 text-center text-xs text-muted-foreground">هنوز ویژگی‌ای به این دسته متصل نشده است؛ از فهرست زیر اضافه کنید.</p>
        ) : (
          <ol className="space-y-1.5">
            {attached.map((attribute, index) => {
              const values = valuesOf(attribute.id);
              return (
                <li key={attribute.id} className="flex items-center gap-2 rounded-xl border bg-white p-1.5 ps-3">
                  <span className="w-5 text-center text-xs text-muted-foreground tabular-nums">{fa(index + 1)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.8125rem] font-semibold">{attribute.name}</span>
                    {values > 0 && <span className="block text-[0.65rem] text-muted-foreground">{fa(values)} محصول مقدار دارد</span>}
                  </span>
                  <TypeBadge type={attribute.type} unit={attribute.unit} isMultiple={attribute.isMultiple} />
                  <div className="flex shrink-0">
                    <IconAction label="بالا" icon={ArrowUp} disabled={index === 0} onClick={() => move(index, -1)} />
                    <IconAction label="پایین" icon={ArrowDown} disabled={index === attached.length - 1} onClick={() => move(index, 1)} />
                    <IconAction label="جدا کردن" icon={X} tone="danger" onClick={() => setIds(ids.filter((id) => id !== attribute.id))} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-labelledby="available-title" className="rounded-xl border bg-mist/30 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 id="available-title" className="text-xs font-semibold">افزودن ویژگی</h3>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="جست‌وجوی ویژگی…" aria-label="جست‌وجوی ویژگی" className="h-8 rounded-lg bg-white ps-8 text-xs" />
          </div>
        </div>
        {attributes.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            هنوز ویژگی‌ای ساخته نشده است. <Link href="/admins/attributes" className="font-semibold text-brand hover:underline">ساخت ویژگی</Link>
          </p>
        ) : available.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">{term ? "ویژگی‌ای با این نام پیدا نشد." : "همه‌ی ویژگی‌ها به این دسته متصل‌اند."}</p>
        ) : (
          <ul className="grid max-h-60 gap-1.5 overflow-y-auto pe-1 sm:grid-cols-2">
            {available.map((attribute) => {
              const Icon = TYPE_ICONS[attribute.type];
              return (
                <li key={attribute.id}>
                  <button type="button" onClick={() => setIds([...ids, attribute.id])} className="flex w-full items-center gap-2 rounded-lg border bg-white px-2.5 py-2 text-start transition-colors hover:border-brand/40 hover:bg-accent/30" aria-label={`افزودن ${attribute.name}`}>
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">{attribute.name}</span>
                    <Plus className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </FormDialog>
  );
}

export function CategoriesView({ rows, attributes }: { rows: CategoryRow[]; attributes: CategoryAttributeOption[] }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  const [typesFor, setTypesFor] = useState<number | null>(null);
  const [attributesFor, setAttributesFor] = useState<number | null>(null);
  const attributeNames = new Map(attributes.map((a) => [a.id, a.name]));

  const openDialog = (category: CategoryRow | null) => {
    setEditing(category);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(category: CategoryRow) {
    if (category.products) {
      await confirm({
        title: `حذف دسته‌ی «${category.name}» ممکن نیست`,
        description: `${fa(category.products)} محصول در این دسته است. ابتدا آن‌ها را به دسته‌ی دیگری منتقل یا حذف کنید.`,
        confirmLabel: "متوجه شدم",
      });
      return;
    }
    const ok = await confirm({
      title: `حذف دسته‌ی «${category.name}»`,
      description: category.types.length ? `${fa(category.types.length)} نوع محصول این دسته هم حذف می‌شود.` : "این دسته برای همیشه حذف می‌شود.",
      confirmLabel: "حذف دسته",
    });
    if (ok) await run(() => deleteCategory({ id: category.id }), { success: "دسته حذف شد." });
  }

  // the dialog reads the live row, so it updates after each refresh
  const typesCategory = rows.find((r) => r.id === typesFor) ?? null;
  const attributesCategory = rows.find((r) => r.id === attributesFor) ?? null;

  return (
    <>
      <PageHeader title="دسته‌بندی‌ها" description="دسته‌های اصلی فروشگاه و انواع محصول در هر دسته." actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />دسته‌ی جدید</Button>} />
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="جست‌وجوی دسته یا نوع…" /></Toolbar>
        {rows.length === 0 ? (
          <EmptyState icon={FolderTree} title="دسته‌ای پیدا نشد" text="برای شروع، اولین دسته را اضافه کنید." action={<Button variant="outline" onClick={() => openDialog(null)}><Plus />دسته‌ی جدید</Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>دسته</Th><Th>انواع</Th><Th>ویژگی‌ها</Th><Th>محصولات</Th><Th>ترتیب</Th><Th>وضعیت</Th><Th className="w-40"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((category) => (
                <Tr key={category.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(category)} className="flex items-center gap-3 text-start">
                      <IconTile icon={category.icon} tint={category.tint} ink={category.ink} />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-semibold hover:text-brand">
                          {category.name}
                          {category.isTobacco && <Badge tone="warning">دخانی</Badge>}
                        </span>
                        <span dir="ltr" className="block text-end text-[0.7rem] whitespace-nowrap text-muted-foreground">{category.slug}</span>
                      </span>
                    </button>
                  </Td>
                  <Td className="max-w-80">
                    <button type="button" onClick={() => setTypesFor(category.id)} className="group flex min-w-56 flex-wrap items-center gap-1 text-start" aria-label={`مدیریت انواع ${category.name}`}>
                      {category.types.slice(0, 4).map((t) => (
                        <span key={t.id} className="rounded-md bg-mist px-1.5 py-0.5 text-[0.7rem]">{t.name}</span>
                      ))}
                      {category.types.length > 4 && <span className="text-[0.7rem] text-muted-foreground group-hover:text-brand">و {fa(category.types.length - 4)} نوع دیگر</span>}
                      {category.types.length === 0 && <span className="text-[0.7rem] text-muted-foreground group-hover:text-brand">افزودن نوع</span>}
                    </button>
                  </Td>
                  <Td className="max-w-80">
                    <button type="button" onClick={() => setAttributesFor(category.id)} className="group flex min-w-48 flex-wrap items-center gap-1 text-start" aria-label={`مدیریت ویژگی‌های ${category.name}`}>
                      {category.attributes.slice(0, 3).map((a) => (
                        <span key={a.id} className="rounded-md bg-[#e8f0ff] px-1.5 py-0.5 text-[0.7rem] text-[#2f5fd0]">{attributeNames.get(a.id)}</span>
                      ))}
                      {category.attributes.length > 3 && <span className="text-[0.7rem] text-muted-foreground group-hover:text-brand">و {fa(category.attributes.length - 3)} ویژگی دیگر</span>}
                      {category.attributes.length === 0 && <span className="flex items-center gap-1 text-[0.7rem] text-muted-foreground group-hover:text-brand"><Plus className="size-3" aria-hidden="true" />اتصال ویژگی</span>}
                    </button>
                  </Td>
                  <Td>{fa(category.products)}</Td>
                  <Td>{fa(category.sortOrder)}</Td>
                  <Td>
                    <Switch checked={category.isActive} aria-label={`فعال بودن ${category.name}`} onCheckedChange={(isActive) => run(() => toggleCategory({ id: category.id, isActive }), { success: isActive ? "دسته فعال شد." : "دسته غیرفعال شد." })} />
                  </Td>
                  <Td>
                    <RowActions onEdit={() => openDialog(category)} onDelete={() => remove(category)}>
                      <IconAction label="ویژگی‌های محصول" icon={SlidersHorizontal} onClick={() => setAttributesFor(category.id)} />
                      <IconAction label="انواع محصول" icon={ListTree} onClick={() => setTypesFor(category.id)} />
                    </RowActions>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {rows.length > 0 && <p className="border-t px-5 py-3 text-xs text-muted-foreground">{fa(rows.length)} دسته</p>}
      </div>
      <CategoryDialog key={key} category={editing} open={open} onClose={() => setOpen(false)} />
      <AttributesDialog key={`attributes-${attributesFor}`} category={attributesCategory} attributes={attributes} open={attributesFor !== null && !!attributesCategory} onClose={() => setAttributesFor(null)} />
      <TypesDialog key={`types-${typesFor}`} category={typesCategory} open={typesFor !== null && !!typesCategory} onClose={() => setTypesFor(null)} />
    </>
  );
}
