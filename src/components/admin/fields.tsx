"use client";

import { useId, useState } from "react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { digitsOnly, fa } from "@/lib/format";
import { JalaliDatePicker } from "./jalali-date-picker";

export function useFormValues<T extends object>(initial: T) {
  const [values, setValues] = useState(initial);
  const set = <K extends keyof T>(key: K, value: T[K]) => setValues((current) => ({ ...current, [key]: value }));
  return { values, set, setValues };
}

interface FieldProps {
  label: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  required?: boolean;
  className?: string;
}

export function Field({ label, error, hint, required, className, id, children }: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
        {label}
        {required && <span className="text-brand" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[0.7rem] leading-5 text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: React.ReactNode) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined);

const inputClass = "h-10 rounded-xl text-[0.8125rem]";

export function TextField({ label, error, hint, required, className, value, onChange, ...props }: FieldProps & Omit<React.ComponentProps<"input">, "value" | "onChange"> & { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} className={cn(inputClass, props.dir === "ltr" && "text-left")} {...props} />
    </Field>
  );
}

export function TextAreaField({ label, error, hint, required, className, value, onChange, rows = 3, ...props }: FieldProps & Omit<React.ComponentProps<"textarea">, "value" | "onChange"> & { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, hint)}
        className="w-full rounded-xl border border-input bg-white px-3.5 py-2.5 text-[0.8125rem] leading-6 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
        {...props}
      />
    </Field>
  );
}

/** Whole numbers. With `money`, shows thousands separators and a currency suffix. */
export function NumberField({ label, error, hint, required, className, value, onChange, money, suffix, placeholder }: FieldProps & { value: string; onChange: (value: string) => void; money?: boolean; suffix?: string; placeholder?: string }) {
  const id = useId();
  const shown = value === "" ? "" : money ? Number(value).toLocaleString("en-US") : value;
  const unit = suffix ?? (money ? "تومان" : undefined);
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <div className="relative">
        <Input
          id={id}
          inputMode="numeric"
          dir="ltr"
          value={shown}
          placeholder={placeholder}
          onChange={(e) => onChange(digitsOnly(e.target.value).slice(0, 12).replace(/^0+(?=\d)/, ""))}
          aria-invalid={!!error}
          aria-describedby={describedBy(id, error, hint)}
          className={cn(inputClass, "text-left tabular-nums", unit && "ps-14")}
        />
        {unit && <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[0.7rem] text-muted-foreground">{unit}</span>}
      </div>
      {money && value !== "" && Number(value) > 0 && !error && <p className="mt-1 text-[0.7rem] text-muted-foreground">{fa(Number(value))} تومان</p>}
    </Field>
  );
}

export function SelectField({ label, error, hint, required, className, value, onChange, options, placeholder }: FieldProps & { value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; placeholder?: string }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, hint)}
        className="h-10 w-full rounded-xl border border-input bg-white ps-3 pe-8 text-[0.8125rem] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </Field>
  );
}

export function SwitchField({ label, description, checked, onChange, className }: { label: React.ReactNode; description?: React.ReactNode; checked: boolean; onChange: (checked: boolean) => void; className?: string }) {
  const id = useId();
  return (
    <div className={cn("flex items-start justify-between gap-4 rounded-xl border bg-white px-3.5 py-3", className)}>
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-[0.8125rem] font-semibold">{label}</span>
        {description && <span className="block text-[0.7rem] leading-5 text-muted-foreground">{description}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} className="mt-1" />
    </div>
  );
}

export function ColorField({ label, error, className, value, onChange }: FieldProps & { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} className={className}>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label} (انتخابگر)`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-input bg-white p-1" />
        <Input id={id} dir="ltr" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className={cn(inputClass, "text-left font-mono")} maxLength={7} />
      </div>
    </Field>
  );
}

/**
 * Jalali date (and time) picker in Iran time. `value` and `onChange` use ISO strings (UTC), so the
 * database keeps standard Gregorian timestamps.
 */
export function DateTimeField({ label, error, hint, className, value, onChange, withTime = true, defaultTime }: FieldProps & { value: string | null; onChange: (iso: string | null) => void; withTime?: boolean; defaultTime?: { hour: number; minute: number } }) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint} className={className}>
      <JalaliDatePicker id={id} value={value} onChange={onChange} withTime={withTime} defaultTime={defaultTime} invalid={!!error} describedBy={describedBy(id, error, hint)} />
    </Field>
  );
}

/** Editable list of short strings, e.g. product features or category types. */
export function TagListField({ label, hint, values, onChange, placeholder, max = 20, error }: { label: string; hint?: string; values: string[]; onChange: (values: string[]) => void; placeholder?: string; max?: number; error?: string }) {
  const id = useId();
  const [draft, setDraft] = useState("");
  function add() {
    const value = draft.trim();
    if (!value || values.includes(value) || values.length >= max) return;
    onChange([...values, value]);
    setDraft("");
  }
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="rounded-xl border border-input bg-white p-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
        {values.length > 0 && (
          <ul className="flex flex-wrap gap-1.5 p-1">
            {values.map((value, i) => (
              <li key={value} className="flex h-7 items-center gap-1 rounded-lg bg-mist ps-2.5 pe-1 text-xs">
                {value}
                <button type="button" onClick={() => onChange(values.filter((_, j) => j !== i))} aria-label={`حذف ${value}`} className="grid size-5 place-items-center rounded-md text-muted-foreground hover:bg-white hover:text-danger">×</button>
              </li>
            ))}
          </ul>
        )}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder={values.length >= max ? "" : placeholder ?? "بنویسید و Enter بزنید"}
          disabled={values.length >= max}
          className="h-8 w-full bg-transparent px-2 text-[0.8125rem] outline-none placeholder:text-muted-foreground"
        />
      </div>
    </Field>
  );
}
