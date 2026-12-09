"use client";

import { useState, useTransition } from "react";
import { BadgeCheck, LoaderCircle, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProfileView } from "@/lib/account";
import { faDay, faPlain, faText } from "@/lib/format";
import { fromJalaliDateTime, JALALI_MONTHS, jalaliMonthLength, toJalaliDateTime, todayJalali } from "@/lib/jalali";
import { useShop } from "@/lib/store";
import { updateProfile } from "@/server/account-actions";
import { selectClass } from "./address-form";
import { PanelHead } from "./ui";

type Errors = Record<string, string | undefined>;

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold">{label}</label>
      {children}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger">{error}</p> : hint && <p className="mt-1 text-[0.7rem] text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Day, month and year as three selects: quicker than a calendar for a date decades back, and native on phones. */
function BirthDate({ value, onChange, invalid }: { value: string; onChange: (iso: string) => void; invalid?: boolean }) {
  const initial = value ? toJalaliDateTime(new Date(value)) : null;
  const [parts, setParts] = useState({ jy: initial?.jy ?? 0, jm: initial?.jm ?? 0, jd: initial?.jd ?? 0 });
  const thisYear = todayJalali().jy;
  const years = Array.from({ length: 83 }, (_, i) => thisYear - 18 - i);
  const days = parts.jy && parts.jm ? jalaliMonthLength(parts.jy, parts.jm) : 31;

  const update = (patch: Partial<typeof parts>) => {
    const next = { ...parts, ...patch };
    if (next.jy && next.jm) next.jd = Math.min(next.jd, jalaliMonthLength(next.jy, next.jm));
    setParts(next);
    // noon, Iran time: the calendar day survives the trip to a DATE column in UTC
    onChange(next.jy && next.jm && next.jd ? fromJalaliDateTime({ ...next, hour: 12, minute: 0 }).toISOString() : "");
  };

  return (
    <div className="grid grid-cols-[1fr_1.4fr_1.2fr] gap-2" role="group" aria-label="تاریخ تولد">
      <select id="birthDate" aria-label="روز" aria-invalid={invalid} value={parts.jd || ""} onChange={(e) => update({ jd: Number(e.target.value) })} className={selectClass}>
        <option value="">روز</option>
        {Array.from({ length: days }, (_, i) => (
          <option key={i + 1} value={i + 1}>{faPlain(i + 1)}</option>
        ))}
      </select>
      <select aria-label="ماه" aria-invalid={invalid} value={parts.jm || ""} onChange={(e) => update({ jm: Number(e.target.value) })} className={selectClass}>
        <option value="">ماه</option>
        {JALALI_MONTHS.map((month, i) => (
          <option key={month} value={i + 1}>{month}</option>
        ))}
      </select>
      <select aria-label="سال" aria-invalid={invalid} value={parts.jy || ""} onChange={(e) => update({ jy: Number(e.target.value) })} className={selectClass}>
        <option value="">سال</option>
        {years.map((year) => (
          <option key={year} value={year}>{faPlain(year)}</option>
        ))}
      </select>
    </div>
  );
}

export function ProfileForm({ profile }: { profile: ProfileView }) {
  const [form, setForm] = useState({ firstName: profile.firstName, lastName: profile.lastName, email: profile.email, nationalCode: faText(profile.nationalCode), birthDate: profile.birthDate });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(true);

  const set = (patch: Partial<typeof form>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => ({ ...current, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
    setSaved(false);
  };
  const bind = (key: "firstName" | "lastName" | "email" | "nationalCode") => ({
    id: key,
    value: form[key],
    "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? `${key}-error` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [key]: e.target.value }),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await updateProfile({ ...form, email: form.email || null, birthDate: form.birthDate || null });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        return;
      }
      useShop.setState({ user: result.data });
      setSaved(true);
      toast.success("اطلاعات حساب ذخیره شد");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <section className="rounded-2xl border p-4 sm:p-5">
        <h2 className="heading mb-4 text-sm">اطلاعات شخصی</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="firstName" label="نام" error={errors.firstName}>
            <Input {...bind("firstName")} autoComplete="given-name" maxLength={100} />
          </Field>
          <Field id="lastName" label="نام خانوادگی" error={errors.lastName}>
            <Input {...bind("lastName")} autoComplete="family-name" maxLength={100} />
          </Field>
          <Field id="nationalCode" label="کد ملی" hint="برای صدور فاکتور رسمی به نام شما." error={errors.nationalCode}>
            <Input {...bind("nationalCode")} dir="ltr" inputMode="numeric" maxLength={12} />
          </Field>
          <Field id="birthDate" label="تاریخ تولد" hint="برای پیشنهادها و تخفیف روز تولدتان." error={errors.birthDate}>
            <BirthDate value={form.birthDate} invalid={!!errors.birthDate} onChange={(birthDate) => set({ birthDate })} />
          </Field>
        </div>
      </section>

      <section className="rounded-2xl border p-4 sm:p-5">
        <h2 className="heading mb-4 text-sm">راه‌های ارتباطی</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="mobile" label="شماره‌ی موبایل" hint="شماره‌ی ورود به حساب است و با کد پیامکی تأیید شده.">
            <div className="relative">
              <Input id="mobile" value={faText(profile.mobile)} dir="ltr" readOnly className="bg-mist pe-10 text-muted-foreground" />
              <BadgeCheck className="absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-success" aria-label="تأییدشده" />
            </div>
          </Field>
          <Field id="email" label="ایمیل (اختیاری)" error={errors.email}>
            <Input {...bind("email")} dir="ltr" type="email" inputMode="email" autoComplete="email" maxLength={191} placeholder="name@example.com" />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden="true" />
          این اطلاعات فقط برای ارسال سفارش و صدور فاکتور استفاده می‌شود.
        </p>
        <Button type="submit" variant="brand" disabled={pending || saved} className="h-11 w-full rounded-xl px-8 sm:w-auto">
          {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {saved && !pending ? "ذخیره شده" : "ذخیره‌ی تغییرات"}
        </Button>
      </div>
      <p className="text-[0.7rem] text-muted-foreground">عضو از {faDay(profile.createdAt)}</p>
    </form>
  );
}

export function ProfilePage({ profile }: { profile: ProfileView }) {
  return (
    <div>
      <PanelHead title="اطلاعات حساب" text="نام شما روی فاکتورها و برچسب مرسوله‌ها می‌آید." />
      <ProfileForm profile={profile} />
    </div>
  );
}
