"use client";

import { useState } from "react";
import { Plus, Quote, Star } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { NumberField, SwitchField, TextAreaField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { RowActions } from "@/components/admin/row-actions";
import { Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa } from "@/lib/format";
import { deleteTestimonial, saveTestimonial, toggleTestimonial } from "./actions";

export interface TestimonialRow {
  id: number;
  authorName: string;
  city: string;
  rating: number;
  body: string;
  isActive: boolean;
  sortOrder: number;
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("flex items-center gap-0.5", className)} role="img" aria-label={`${fa(value)} از ۵ ستاره`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={cn("size-3.5", n <= value ? "fill-[#f5a524] text-[#f5a524]" : "text-border")} aria-hidden="true" />
      ))}
    </span>
  );
}

/** Five-star radio group. */
function RatingField({ value, onChange, error }: { value: number; onChange: (value: number) => void; error?: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-semibold">امتیاز <span className="text-brand" aria-hidden="true">*</span></legend>
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer rounded-md p-0.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring" onMouseEnter={() => setHover(n)}>
            <input type="radio" name="rating" value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" aria-label={`${fa(n)} ستاره`} />
            <Star className={cn("size-6 transition-colors", n <= shown ? "fill-[#f5a524] text-[#f5a524]" : "text-border")} aria-hidden="true" />
          </label>
        ))}
        <span className="ms-2 text-xs text-muted-foreground">{fa(value)} از ۵</span>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </fieldset>
  );
}

const EMPTY = { authorName: "", city: "", rating: 5, body: "", isActive: true, sortOrder: "0" };

function TestimonialDialog({ row, open, onClose }: { row: TestimonialRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(row ? { ...row, sortOrder: String(row.sortOrder) } : EMPTY);

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={row ? `ویرایش نظر ${row.authorName}` : "نظر جدید"}
      description="در بخش «نظر مشتریان» صفحه‌ی اصلی نمایش داده می‌شود."
      pending={pending}
      onSubmit={() =>
        run(() => saveTestimonial({ id: row?.id, authorName: values.authorName, city: values.city, rating: values.rating, body: values.body, isActive: values.isActive, sortOrder: Number(values.sortOrder) || 0 }), {
          success: row ? "نظر ذخیره شد." : "نظر اضافه شد.",
          onSuccess: onClose,
        })
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="نام مشتری" required value={values.authorName} error={errors.authorName} maxLength={100} onChange={(v) => set("authorName", v)} />
        <TextField label="شهر" value={values.city} error={errors.city} maxLength={100} onChange={(v) => set("city", v)} />
      </div>
      <RatingField value={values.rating} onChange={(v) => set("rating", v)} error={errors.rating} />
      <TextAreaField label="متن نظر" required rows={5} value={values.body} error={errors.body} maxLength={2000} onChange={(v) => set("body", v)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="ترتیب نمایش" value={values.sortOrder} error={errors.sortOrder} onChange={(v) => set("sortOrder", v)} hint="عدد کمتر، جلوتر." />
        <SwitchField label="فعال" description="نظر غیرفعال در سایت دیده نمی‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
      </div>
    </FormDialog>
  );
}

export function TestimonialsView({ rows, page, pages, total }: { rows: TestimonialRow[]; page: number; pages: number; total: number }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<TestimonialRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (row: TestimonialRow | null) => {
    setEditing(row);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(row: TestimonialRow) {
    const ok = await confirm({ title: `حذف نظر ${row.authorName}`, description: "این نظر برای همیشه حذف می‌شود. برای پنهان کردن، غیرفعالش کنید.", confirmLabel: "حذف" });
    if (ok) await run(() => deleteTestimonial({ id: row.id }), { success: "نظر حذف شد." });
  }

  return (
    <>
      <PageHeader title="نظر مشتریان" description="نظرهای منتخب مشتری‌ها برای صفحه‌ی اصلی. نظرهای ثبت‌شده روی محصولات در «نظرات محصولات» مدیریت می‌شوند." actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />نظر جدید</Button>} />
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="نام، شهر یا متن…" /></Toolbar>
        {rows.length === 0 ? (
          <EmptyState icon={Quote} title="نظری پیدا نشد" text="نظرهای واقعی مشتری‌ها اعتماد خریداران تازه را بیشتر می‌کند." action={<Button variant="outline" onClick={() => openDialog(null)}><Plus />نظر جدید</Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>مشتری</Th><Th>نظر</Th><Th>امتیاز</Th><Th>ترتیب</Th><Th>فعال</Th><Th className="w-24"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(row)} className="flex items-center gap-3 text-start">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-brand" aria-hidden="true">{row.authorName.trim().charAt(0)}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold whitespace-nowrap hover:text-brand">{row.authorName}</span>
                        {row.city && <span className="block text-[0.7rem] text-muted-foreground">{row.city}</span>}
                      </span>
                    </button>
                  </Td>
                  <Td className="max-w-md"><p className="line-clamp-2 text-xs leading-6 text-muted-foreground">{row.body}</p></Td>
                  <Td><Stars value={row.rating} /></Td>
                  <Td>{fa(row.sortOrder)}</Td>
                  <Td>
                    <Switch checked={row.isActive} aria-label={`فعال بودن نظر ${row.authorName}`} onCheckedChange={(isActive) => run(() => toggleTestimonial({ id: row.id, isActive }), { success: isActive ? "نظر فعال شد." : "نظر غیرفعال شد." })} />
                  </Td>
                  <Td><RowActions onEdit={() => openDialog(row)} onDelete={() => remove(row)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
      <TestimonialDialog key={key} row={editing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
