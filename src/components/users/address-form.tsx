"use client";

import { useState, useTransition } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AddressView, LocationProvince } from "@/lib/account";
import { faText } from "@/lib/format";
import { saveAddress } from "@/server/account-actions";

export interface Self {
  firstName: string;
  lastName: string;
  mobile: string;
}

const LABELS = ["خانه", "محل کار", "خانه‌ی والدین"];

export const selectClass =
  "h-11 w-full appearance-none rounded-lg border border-input bg-white bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%235a606b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")] bg-[length:1rem] bg-[position:left_0.85rem_center] bg-no-repeat ps-3.5 pe-9 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-mist disabled:opacity-60 aria-invalid:border-destructive sm:text-sm";

function Field({ id, label, error, className, children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold">{label}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Province, then the cities of that province: both are ids from the database. */
export function LocationSelects({
  locations,
  provinceId,
  cityId,
  onChange,
  errors,
  idPrefix = "",
}: {
  locations: LocationProvince[];
  provinceId: number;
  cityId: number;
  onChange: (value: { provinceId: number; cityId: number }) => void;
  errors?: { provinceId?: string; cityId?: string };
  idPrefix?: string;
}) {
  const cities = locations.find((p) => p.id === provinceId)?.cities ?? [];
  return (
    <>
      <Field id={`${idPrefix}provinceId`} label="استان" error={errors?.provinceId}>
        <select
          id={`${idPrefix}provinceId`}
          value={provinceId || ""}
          autoComplete="address-level1"
          aria-invalid={!!errors?.provinceId}
          onChange={(e) => {
            const next = Number(e.target.value);
            const only = locations.find((p) => p.id === next)?.cities;
            onChange({ provinceId: next, cityId: only?.length === 1 ? only[0].id : 0 });
          }}
          className={selectClass}
        >
          <option value="">انتخاب استان</option>
          {locations.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </Field>
      <Field id={`${idPrefix}cityId`} label="شهر" error={errors?.cityId}>
        <select id={`${idPrefix}cityId`} value={cityId || ""} autoComplete="address-level2" disabled={!provinceId} aria-invalid={!!errors?.cityId} onChange={(e) => onChange({ provinceId, cityId: Number(e.target.value) })} className={selectClass}>
          <option value="">{provinceId ? "انتخاب شهر" : "ابتدا استان را انتخاب کنید"}</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Field>
    </>
  );
}

type Errors = Record<string, string | undefined>;

export function AddressForm({ address, locations, self, onSaved, onCancel }: { address?: AddressView | null; locations: LocationProvince[]; self: Self; onSaved: (address: AddressView) => void; onCancel?: () => void }) {
  const [form, setForm] = useState(() => ({
    title: address?.title ?? "",
    provinceId: address?.provinceId ?? 0,
    cityId: address?.cityId ?? 0,
    address: address?.address ?? "",
    postalCode: faText(address?.postalCode ?? ""),
    receiverFirstName: address?.receiverFirstName ?? self.firstName,
    receiverLastName: address?.receiverLastName ?? self.lastName,
    receiverMobile: faText(address?.receiverMobile ?? self.mobile),
    isDefault: address?.isDefault ?? false,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [pending, start] = useTransition();
  const isSelf = form.receiverFirstName === self.firstName && form.receiverLastName === self.lastName && faText(self.mobile) === form.receiverMobile;

  const set = (patch: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => ({ ...current, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])), _: undefined }));
  };
  const text = (key: "address" | "postalCode" | "receiverFirstName" | "receiverLastName" | "receiverMobile") => ({
    id: key,
    value: form[key],
    "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? `${key}-error` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [key]: e.target.value }),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await saveAddress({ ...form, id: address?.id ?? null, title: form.title || null });
      if (!result.ok) {
        setErrors({ ...(result.fieldErrors ?? {}), _: result.fieldErrors ? undefined : result.error });
        const first = Object.keys(result.fieldErrors ?? {})[0];
        if (first) document.getElementById(first)?.focus();
        return;
      }
      onSaved(result.data);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3.5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-xs font-semibold">عنوان (اختیاری)</span>
        <div className="flex flex-wrap gap-1.5">
          {LABELS.map((label) => (
            <button key={label} type="button" aria-pressed={form.title === label} onClick={() => set({ title: form.title === label ? "" : label })} className={cn("h-8 rounded-full border px-3 text-xs transition-colors", form.title === label ? "border-carbon bg-carbon text-white" : "hover:border-input hover:bg-mist")}>
              {label}
            </button>
          ))}
          <Input aria-label="عنوان دلخواه" value={LABELS.includes(form.title) ? "" : form.title} onChange={(e) => set({ title: e.target.value })} placeholder="عنوان دلخواه" maxLength={50} className="h-8 w-32 rounded-full px-3 text-xs sm:text-xs" />
        </div>
      </div>

      <LocationSelects locations={locations} provinceId={form.provinceId} cityId={form.cityId} errors={errors} onChange={(value) => set(value)} />

      <Field id="address" label="نشانی پستی" error={errors.address} className="sm:col-span-2">
        <Textarea {...text("address")} rows={3} maxLength={500} autoComplete="street-address" placeholder="خیابان، کوچه، پلاک، طبقه و واحد" className="min-h-22 bg-white text-base sm:text-sm" />
      </Field>
      <Field id="postalCode" label="کد پستی ده‌رقمی" error={errors.postalCode}>
        <Input {...text("postalCode")} dir="ltr" inputMode="numeric" autoComplete="postal-code" maxLength={14} />
      </Field>

      <div className="flex items-end sm:col-span-2">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs">
          <Checkbox checked={isSelf} onCheckedChange={(value) => value === true && set({ receiverFirstName: self.firstName, receiverLastName: self.lastName, receiverMobile: faText(self.mobile) })} />
          گیرنده‌ی سفارش خودم هستم
        </label>
      </div>
      <Field id="receiverFirstName" label="نام گیرنده" error={errors.receiverFirstName}>
        <Input {...text("receiverFirstName")} autoComplete="given-name" maxLength={100} />
      </Field>
      <Field id="receiverLastName" label="نام خانوادگی گیرنده" error={errors.receiverLastName}>
        <Input {...text("receiverLastName")} autoComplete="family-name" maxLength={100} />
      </Field>
      <Field id="receiverMobile" label="موبایل گیرنده" error={errors.receiverMobile}>
        <Input {...text("receiverMobile")} dir="ltr" type="tel" inputMode="tel" autoComplete="tel" maxLength={18} />
      </Field>

      {!address?.isDefault && (
        <label className="flex cursor-pointer items-center gap-2.5 self-end pb-3 text-xs">
          <Checkbox checked={form.isDefault} onCheckedChange={(value) => set({ isDefault: value === true })} />
          نشانی پیش‌فرض باشد
        </label>
      )}

      {errors._ && <p role="alert" className="text-xs text-danger sm:col-span-2">{errors._}</p>}
      <div className="flex gap-2 pt-1 sm:col-span-2 sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" className="h-11 flex-1 rounded-xl sm:flex-none" onClick={onCancel}>انصراف</Button>
        )}
        <Button type="submit" variant="brand" disabled={pending} className="h-11 flex-[2] rounded-xl px-6 sm:flex-none">
          {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {address ? "ذخیره‌ی تغییرات" : "ذخیره‌ی نشانی"}
        </Button>
      </div>
    </form>
  );
}

/** The form in a dialog that becomes a bottom sheet on phones. */
export function AddressDialog({ open, onOpenChange, ...props }: { open: boolean; onOpenChange: (open: boolean) => void } & Omit<React.ComponentProps<typeof AddressForm>, "onCancel">) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] gap-0 overflow-y-auto overscroll-contain p-5 sm:max-w-xl sm:rounded-3xl sm:p-6 max-sm:inset-x-0 max-sm:start-0 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))] rtl:max-sm:translate-x-0">
        <DialogTitle className="heading text-base font-bold">{props.address ? "ویرایش نشانی" : "نشانی جدید"}</DialogTitle>
        <DialogDescription className="mt-1 mb-5 text-xs">سفارش‌ها به این نشانی و به نام گیرنده‌ی آن ارسال می‌شوند.</DialogDescription>
        <AddressForm {...props} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
