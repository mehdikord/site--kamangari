"use client";

import { useState } from "react";
import { Plus, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { NumberField, SwitchField, TextAreaField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { ImageField } from "@/components/admin/media/media-picker";
import { RowActions } from "@/components/admin/row-actions";
import { Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { EmptyState, PageHeader, Thumb } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa } from "@/lib/format";
import type { MediaItem } from "@/lib/media";
import { toSlug } from "@/lib/validation";
import { deleteBrand, saveBrand, toggleBrand } from "./actions";

export interface BrandRow {
  id: number;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  logo: MediaItem | null;
  products: number;
}

const EMPTY = { name: "", slug: "", description: "", isActive: true, sortOrder: "0", logo: null as MediaItem | null };

function BrandDialog({ brand, open, onClose }: { brand: BrandRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(brand ? { ...brand, sortOrder: String(brand.sortOrder) } : EMPTY);
  const [slugTouched, setSlugTouched] = useState(!!brand);

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={brand ? `ویرایش برند «${brand.name}»` : "برند جدید"}
      pending={pending}
      onSubmit={() =>
        run(() => saveBrand({ id: brand?.id, name: values.name, slug: values.slug, description: values.description, logoId: values.logo?.id ?? null, isActive: values.isActive, sortOrder: Number(values.sortOrder) || 0 }), {
          success: brand ? "برند ذخیره شد." : "برند اضافه شد.",
          onSuccess: onClose,
        })
      }
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <div className="space-y-4">
          <TextField label="نام برند" required value={values.name} error={errors.name} maxLength={100} onChange={(v) => { set("name", v); if (!slugTouched) set("slug", toSlug(v)); }} />
          <TextField label="نامک (slug)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
        </div>
        <ImageField label="لوگو" value={values.logo} onChange={(v) => set("logo", v)} aspect="aspect-square" />
      </div>
      <TextAreaField label="توضیحات" value={values.description} error={errors.description} onChange={(v) => set("description", v)} maxLength={2000} />
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="ترتیب نمایش" value={values.sortOrder} onChange={(v) => set("sortOrder", v)} hint="عدد کمتر، جلوتر." />
        <SwitchField label="فعال" description="برند غیرفعال در فیلترهای فروشگاه دیده نمی‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
      </div>
    </FormDialog>
  );
}

export function BrandsView({ rows, page, pages, total }: { rows: BrandRow[]; page: number; pages: number; total: number }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<BrandRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (brand: BrandRow | null) => {
    setEditing(brand);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(brand: BrandRow) {
    const ok = await confirm({
      title: `حذف برند «${brand.name}»`,
      description: brand.products ? `${fa(brand.products)} محصول به این برند متصل است. محصولات حذف نمی‌شوند و فقط بدون برند می‌مانند.` : "این برند برای همیشه حذف می‌شود.",
      confirmLabel: "حذف برند",
    });
    if (ok) await run(() => deleteBrand({ id: brand.id }), { success: "برند حذف شد." });
  }

  return (
    <>
      <PageHeader title="برندها" description="برندهایی که به محصولات نسبت داده می‌شوند." actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />برند جدید</Button>} />
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="جست‌وجوی برند…" /></Toolbar>
        {rows.length === 0 ? (
          <EmptyState icon={Tag} title="برندی پیدا نشد" text="برای شروع، اولین برند را اضافه کنید." action={<Button variant="outline" onClick={() => openDialog(null)}><Plus />برند جدید</Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>برند</Th><Th>نامک</Th><Th>محصولات</Th><Th>ترتیب</Th><Th>وضعیت</Th><Th className="w-24"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((brand) => (
                <Tr key={brand.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(brand)} className="flex items-center gap-3 text-start">
                      <Thumb src={brand.logo?.url} className="size-10" />
                      <span className="font-semibold hover:text-brand">{brand.name}</span>
                    </button>
                  </Td>
                  <Td><span dir="ltr" className="text-xs text-muted-foreground">{brand.slug}</span></Td>
                  <Td>{fa(brand.products)}</Td>
                  <Td>{fa(brand.sortOrder)}</Td>
                  <Td>
                    <Switch checked={brand.isActive} aria-label={`فعال بودن ${brand.name}`} onCheckedChange={(isActive) => run(() => toggleBrand({ id: brand.id, isActive }), { success: isActive ? "برند فعال شد." : "برند غیرفعال شد." })} />
                  </Td>
                  <Td><RowActions onEdit={() => openDialog(brand)} onDelete={() => remove(brand)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
      <BrandDialog key={key} brand={editing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
