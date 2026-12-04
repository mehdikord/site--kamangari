"use client";

import { useState } from "react";
import { BadgePercent, Copy, Plus, Truck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { DateTimeField, NumberField, SwitchField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { IconAction, RowActions } from "@/components/admin/row-actions";
import { FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader, type Tone } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate, toman } from "@/lib/format";
import { deleteCoupon, saveCoupon, toggleCoupon } from "./actions";

export type CouponType = "PERCENT" | "FIXED" | "FREE_SHIPPING";
export type CouponState = "active" | "scheduled" | "expired" | "exhausted" | "inactive";

export interface CouponRow {
  id: number;
  code: string;
  label: string;
  type: CouponType;
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  state: CouponState;
}

const STATE: Record<CouponState, { label: string; tone: Tone }> = {
  active: { label: "فعال", tone: "success" },
  scheduled: { label: "زمان‌بندی‌شده", tone: "info" },
  expired: { label: "منقضی", tone: "neutral" },
  exhausted: { label: "تمام‌شده", tone: "warning" },
  inactive: { label: "غیرفعال", tone: "neutral" },
};

const TYPES: { value: CouponType; label: string; hint: string }[] = [
  { value: "PERCENT", label: "درصدی", hint: "درصدی از جمع سبد" },
  { value: "FIXED", label: "مبلغ ثابت", hint: "مبلغی مشخص به تومان" },
  { value: "FREE_SHIPPING", label: "ارسال رایگان", hint: "هزینه‌ی ارسال صفر می‌شود" },
];

function describe(c: Pick<CouponRow, "type" | "value" | "maxDiscount">) {
  if (c.type === "PERCENT") return `${fa(c.value)}٪ تخفیف${c.maxDiscount ? ` تا سقف ${toman(c.maxDiscount)}` : ""}`;
  if (c.type === "FIXED") return `${toman(c.value)} تخفیف`;
  return "ارسال رایگان";
}

const EMPTY = { code: "", label: "", type: "PERCENT" as CouponType, value: "", maxDiscount: "", minSubtotal: "0", usageLimit: "", startsAt: null as string | null, expiresAt: null as string | null, isActive: true };
const str = (v: number | null) => (v === null ? "" : String(v));

function randomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

function CouponDialog({ coupon, open, onClose }: { coupon: CouponRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(
    coupon
      ? { ...coupon, value: String(coupon.value), maxDiscount: str(coupon.maxDiscount), minSubtotal: String(coupon.minSubtotal), usageLimit: str(coupon.usageLimit) }
      : EMPTY,
  );

  const submit = () =>
    run(
      () =>
        saveCoupon({
          id: coupon?.id,
          code: values.code,
          label: values.label,
          type: values.type,
          value: values.type === "FREE_SHIPPING" ? 0 : values.value,
          maxDiscount: values.maxDiscount,
          minSubtotal: values.minSubtotal || "0",
          usageLimit: values.usageLimit,
          startsAt: values.startsAt,
          expiresAt: values.expiresAt,
          isActive: values.isActive,
        }),
      { success: coupon ? "کد تخفیف ذخیره شد." : "کد تخفیف ساخته شد.", onSuccess: onClose },
    );

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={coupon ? `ویرایش کد ${coupon.code}` : "کد تخفیف جدید"}
      pending={pending}
      onSubmit={submit}
      footerStart={coupon ? <span className="text-xs text-muted-foreground">{fa(coupon.usedCount)} بار استفاده شده</span> : undefined}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <TextField label="کد" required dir="ltr" value={values.code} error={errors.code} maxLength={30} placeholder="SUMMER20" onChange={(v) => set("code", v.toUpperCase())} className="[&_input]:font-mono [&_input]:tracking-wider" />
          {!errors.code && (
            <button type="button" onClick={() => set("code", randomCode())} className="mt-1 text-[0.7rem] font-semibold text-brand hover:underline">ساخت کد تصادفی</button>
          )}
        </div>
        <TextField label="عنوان" required value={values.label} error={errors.label} maxLength={255} placeholder="مثلاً ۱۰٪ تخفیف تابستانه" onChange={(v) => set("label", v)} hint="در سبد خرید به مشتری نمایش داده می‌شود." />
      </div>

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold">نوع تخفیف</legend>
        <div role="radiogroup" className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => {
            const active = values.type === t.value;
            return (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => set("type", t.value)}
                className={cn("rounded-xl border px-3 py-2.5 text-start transition-colors", active ? "border-brand bg-accent/60 ring-1 ring-brand" : "bg-white hover:bg-mist")}
              >
                <span className="block text-[0.8125rem] font-semibold">{t.label}</span>
                <span className="block text-[0.68rem] leading-5 text-muted-foreground">{t.hint}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {values.type !== "FREE_SHIPPING" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {values.type === "PERCENT" ? (
            <>
              <NumberField label="درصد تخفیف" required suffix="٪" value={values.value} error={errors.value} onChange={(v) => set("value", v.slice(0, 3))} />
              <NumberField label="سقف تخفیف" money value={values.maxDiscount} error={errors.maxDiscount} onChange={(v) => set("maxDiscount", v)} hint="خالی یعنی بدون سقف." />
            </>
          ) : (
            <NumberField label="مبلغ تخفیف" required money value={values.value} error={errors.value} onChange={(v) => set("value", v)} />
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="حداقل مبلغ سبد" money value={values.minSubtotal} error={errors.minSubtotal} onChange={(v) => set("minSubtotal", v)} hint="صفر یعنی بدون محدودیت." />
        <NumberField label="سقف تعداد استفاده" suffix="بار" value={values.usageLimit} error={errors.usageLimit} onChange={(v) => set("usageLimit", v)} hint="خالی یعنی نامحدود." />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <DateTimeField label="شروع" defaultTime={{ hour: 0, minute: 0 }} value={values.startsAt} error={errors.startsAt} onChange={(v) => set("startsAt", v)} hint="خالی یعنی از همین حالا." />
        <DateTimeField label="پایان" defaultTime={{ hour: 23, minute: 59 }} value={values.expiresAt} error={errors.expiresAt} onChange={(v) => set("expiresAt", v)} hint="خالی یعنی بدون تاریخ انقضا." />
      </div>

      <SwitchField label="فعال" description="کد غیرفعال در سبد خرید پذیرفته نمی‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
    </FormDialog>
  );
}

export function CouponsView({ rows, page, pages, total, counts }: { rows: CouponRow[]; page: number; pages: number; total: number; counts: Record<CouponState | "all", number> }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<CouponRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (coupon: CouponRow | null) => {
    setEditing(coupon);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(coupon: CouponRow) {
    const ok = await confirm({ title: `حذف کد ${coupon.code}`, description: "این کد تخفیف برای همیشه حذف می‌شود.", confirmLabel: "حذف کد" });
    if (ok) await run(() => deleteCoupon({ id: coupon.id }), { success: "کد تخفیف حذف شد." });
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("کد کپی شد.");
    } catch {
      toast.error("کپی انجام نشد.");
    }
  }

  return (
    <>
      <PageHeader title="کدهای تخفیف" description="کدهایی که مشتری در سبد خرید وارد می‌کند." actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />کد جدید</Button>} />
      <div className="mb-4">
        <FilterTabs
          param="state"
          options={[
            { value: "", label: "همه", count: counts.all },
            ...(Object.keys(STATE) as CouponState[]).map((s) => ({ value: s, label: STATE[s].label, count: counts[s] })),
          ]}
        />
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="جست‌وجوی کد یا عنوان…" /></Toolbar>
        {rows.length === 0 ? (
          <EmptyState icon={BadgePercent} title="کد تخفیفی پیدا نشد" text="کدهای تخفیف برای کمپین‌ها، مشتریان جدید یا ارسال رایگان." action={<Button variant="outline" onClick={() => openDialog(null)}><Plus />کد جدید</Button>} />
        ) : (
          <Table>
            <thead>
              <tr><Th>کد</Th><Th>تخفیف</Th><Th>حداقل سبد</Th><Th>استفاده</Th><Th>بازه</Th><Th>وضعیت</Th><Th>فعال</Th><Th className="w-28"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((coupon) => (
                <Tr key={coupon.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(coupon)} className="text-start">
                      <span dir="ltr" className="inline-block rounded-lg border border-dashed border-brand/40 bg-accent/40 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-brand">{coupon.code}</span>
                      <span className="mt-1 block max-w-56 truncate text-[0.7rem] text-muted-foreground">{coupon.label}</span>
                    </button>
                  </Td>
                  <Td>
                    <span className="flex items-center gap-1.5 text-[0.8125rem]">
                      {coupon.type === "FREE_SHIPPING" && <Truck className="size-3.5 text-muted-foreground" aria-hidden="true" />}
                      {describe(coupon)}
                    </span>
                  </Td>
                  <Td>{coupon.minSubtotal ? toman(coupon.minSubtotal) : <span className="text-muted-foreground">—</span>}</Td>
                  <Td>
                    <span className="tabular-nums">{fa(coupon.usedCount)}</span>
                    <span className="text-muted-foreground"> / {coupon.usageLimit === null ? "∞" : fa(coupon.usageLimit)}</span>
                    {coupon.usageLimit !== null && (
                      <span className="mt-1 block h-1 w-16 overflow-hidden rounded-full bg-mist" aria-hidden="true">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (coupon.usedCount / coupon.usageLimit) * 100)}%` }} />
                      </span>
                    )}
                  </Td>
                  <Td className="text-[0.7rem] leading-5 text-muted-foreground">
                    {coupon.startsAt || coupon.expiresAt ? (
                      <>
                        {coupon.startsAt && <span className="block">از {faDate(Date.parse(coupon.startsAt))}</span>}
                        {coupon.expiresAt && <span className="block">تا {faDate(Date.parse(coupon.expiresAt))}</span>}
                      </>
                    ) : (
                      "بدون محدودیت زمانی"
                    )}
                  </Td>
                  <Td><Badge tone={STATE[coupon.state].tone} dot>{STATE[coupon.state].label}</Badge></Td>
                  <Td>
                    <Switch checked={coupon.isActive} aria-label={`فعال بودن ${coupon.code}`} onCheckedChange={(isActive) => run(() => toggleCoupon({ id: coupon.id, isActive }), { success: isActive ? "کد فعال شد." : "کد غیرفعال شد." })} />
                  </Td>
                  <Td>
                    <RowActions onEdit={() => openDialog(coupon)} onDelete={() => remove(coupon)}>
                      <IconAction label="کپی کد" icon={Copy} onClick={() => copy(coupon.code)} />
                    </RowActions>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
      <CouponDialog key={key} coupon={editing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
