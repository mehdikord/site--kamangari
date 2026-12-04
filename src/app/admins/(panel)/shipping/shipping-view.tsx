"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin, Plus, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { NumberField, SelectField, SwitchField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { RowActions } from "@/components/admin/row-actions";
import { Table, Td, Th, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, toman } from "@/lib/format";
import { PROVINCES } from "@/lib/provinces";
import { deleteShippingMethod, saveShippingMethod, toggleShippingMethod } from "./actions";

export interface ShippingRow {
  id: number;
  code: string;
  name: string;
  eta: string;
  cost: number;
  freeEligible: boolean;
  province: string;
  isActive: boolean;
  sortOrder: number;
  orders: number;
}

const EMPTY = { code: "", name: "", eta: "", cost: "0", freeEligible: true, province: "", isActive: true, sortOrder: "0" };

function ShippingDialog({ method, open, onClose, freeThreshold }: { method: ShippingRow | null; open: boolean; onClose: () => void; freeThreshold: number }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(method ? { ...method, cost: String(method.cost), sortOrder: String(method.sortOrder) } : EMPTY);

  const submit = () =>
    run(
      () =>
        saveShippingMethod({
          id: method?.id,
          code: values.code,
          name: values.name,
          eta: values.eta,
          cost: values.cost || "0",
          freeEligible: values.freeEligible,
          province: values.province || null,
          isActive: values.isActive,
          sortOrder: Number(values.sortOrder) || 0,
        }),
      { success: method ? "روش ارسال ذخیره شد." : "روش ارسال اضافه شد.", onSuccess: onClose },
    );

  return (
    <FormDialog open={open} onOpenChange={(o) => !o && onClose()} title={method ? `ویرایش «${method.name}»` : "روش ارسال جدید"} pending={pending} onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <TextField label="نام روش" required value={values.name} error={errors.name} maxLength={100} placeholder="مثلاً پست پیشتاز" onChange={(v) => set("name", v)} />
        <TextField label="شناسه" required dir="ltr" value={values.code} error={errors.code} maxLength={50} placeholder="post" onChange={(v) => set("code", v.toLowerCase())} hint="انگلیسی و یکتا." />
      </div>
      <TextField label="زمان تحویل" required value={values.eta} error={errors.eta} maxLength={150} placeholder="مثلاً ۲ تا ۴ روز کاری" onChange={(v) => set("eta", v)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="هزینه‌ی ارسال" money value={values.cost} error={errors.cost} onChange={(v) => set("cost", v)} hint="صفر یعنی همیشه رایگان." />
        <SelectField
          label="محدود به استان"
          value={values.province}
          error={errors.province}
          onChange={(v) => set("province", v)}
          placeholder="همه‌ی استان‌ها"
          options={PROVINCES.map((p) => ({ value: p, label: p }))}
          hint="مثلاً پیک فقط برای تهران."
        />
      </div>
      <SwitchField
        label="مشمول ارسال رایگان"
        description={freeThreshold > 0 ? `برای سبدهای بالای ${toman(freeThreshold)} هزینه‌ی این روش صفر می‌شود.` : "آستانه‌ی ارسال رایگان در تنظیمات غیرفعال است."}
        checked={values.freeEligible}
        onChange={(v) => set("freeEligible", v)}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="ترتیب نمایش" value={values.sortOrder} onChange={(v) => set("sortOrder", v)} hint="عدد کمتر، جلوتر." />
        <SwitchField label="فعال" description="در صفحه‌ی پرداخت نمایش داده شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
      </div>
    </FormDialog>
  );
}

export function ShippingView({ rows, freeThreshold }: { rows: ShippingRow[]; freeThreshold: number }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<ShippingRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (method: ShippingRow | null) => {
    setEditing(method);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(method: ShippingRow) {
    const ok = await confirm({
      title: `حذف «${method.name}»`,
      description: method.orders ? `در ${fa(method.orders)} سفارش استفاده شده است. سابقه‌ی سفارش‌ها (نام و هزینه) حفظ می‌شود. اگر فقط نمی‌خواهید نمایش داده شود، غیرفعالش کنید.` : "این روش ارسال حذف می‌شود.",
      confirmLabel: "حذف روش",
    });
    if (ok) await run(() => deleteShippingMethod({ id: method.id }), { success: "روش ارسال حذف شد." });
  }

  return (
    <>
      <PageHeader
        title="روش‌های ارسال"
        description={
          <>
            گزینه‌هایی که مشتری در صفحه‌ی پرداخت می‌بیند.{" "}
            {freeThreshold > 0 ? <>ارسال رایگان از {toman(freeThreshold)} — </> : null}
            <Link href="/admins/settings" className="font-semibold text-brand hover:underline">تغییر در تنظیمات</Link>
          </>
        }
        actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />روش جدید</Button>}
      />
      <div className="overflow-hidden rounded-2xl border bg-white">
        {rows.length === 0 ? (
          <EmptyState icon={Truck} title="هنوز روش ارسالی تعریف نشده" text="بدون روش ارسال فعال، مشتری نمی‌تواند سفارش ثبت کند." action={<Button variant="outline" onClick={() => openDialog(null)}><Plus />روش جدید</Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>روش</Th><Th>هزینه</Th><Th>زمان تحویل</Th><Th>محدوده</Th><Th>سفارش‌ها</Th><Th>فعال</Th><Th className="w-24"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((method) => (
                <Tr key={method.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(method)} className="flex items-center gap-3 text-start">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mist text-muted-foreground"><Truck className="size-4.5" aria-hidden="true" /></span>
                      <span>
                        <span className="block font-semibold hover:text-brand">{method.name}</span>
                        <span dir="ltr" className="block text-end text-[0.7rem] text-muted-foreground">{method.code}</span>
                      </span>
                    </button>
                  </Td>
                  <Td>
                    {method.cost ? toman(method.cost) : <Badge tone="success">رایگان</Badge>}
                    {method.freeEligible && method.cost > 0 && freeThreshold > 0 && <span className="mt-0.5 block text-[0.68rem] text-muted-foreground">مشمول ارسال رایگان</span>}
                  </Td>
                  <Td className="text-[0.8125rem]">{method.eta}</Td>
                  <Td>
                    {method.province ? (
                      <span className="inline-flex items-center gap-1 text-[0.8125rem]"><MapPin className="size-3.5 text-muted-foreground" aria-hidden="true" />{method.province}</span>
                    ) : (
                      <span className="text-muted-foreground">سراسر کشور</span>
                    )}
                  </Td>
                  <Td>{fa(method.orders)}</Td>
                  <Td>
                    <Switch checked={method.isActive} aria-label={`فعال بودن ${method.name}`} onCheckedChange={(isActive) => run(() => toggleShippingMethod({ id: method.id, isActive }), { success: isActive ? "روش ارسال فعال شد." : "روش ارسال غیرفعال شد." })} />
                  </Td>
                  <Td><RowActions onEdit={() => openDialog(method)} onDelete={() => remove(method)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
      <ShippingDialog key={key} method={editing} open={open} onClose={() => setOpen(false)} freeThreshold={freeThreshold} />
    </>
  );
}
