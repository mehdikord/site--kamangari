"use client";

import { useId, useState } from "react";
import { Check, Search } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { Field, TextField } from "@/components/admin/fields";
import type { AttributeDef } from "@/lib/attributes";
import { fa, latinDigits } from "@/lib/format";

/** One attribute's value while the product form is open. */
export interface AttributeDraft {
  text: string;
  optionIds: number[];
  bool: boolean | null;
}

export const EMPTY_DRAFT: AttributeDraft = { text: "", optionIds: [], bool: null };

export const isDraftFilled = (attribute: AttributeDef, draft: AttributeDraft | undefined) =>
  !!draft && (attribute.type === "SELECT" ? draft.optionIds.length > 0 : attribute.type === "CHECKBOX" ? draft.bool !== null : draft.text.trim() !== "");

const label = (attribute: AttributeDef) => attribute.name;

function NumberInput({ attribute, value, onChange, error }: { attribute: AttributeDef; value: string; onChange: (value: string) => void; error?: string }) {
  const id = useId();
  return (
    <Field id={id} label={label(attribute)} required={attribute.isRequired} error={error} hint={attribute.description || undefined}>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          dir="ltr"
          value={value}
          // digits, one decimal point and a leading minus; Persian digits are converted as you type
          onChange={(e) => onChange(latinDigits(e.target.value).replace(/[٫/]/g, ".").replace(/[^\d.-]/g, "").replace(/(?!^)-/g, "").replace(/(\..*)\./g, "$1").slice(0, 18))}
          aria-invalid={!!error}
          className={cn("h-10 rounded-xl text-left text-[0.8125rem] tabular-nums", attribute.unit && "ps-20")}
        />
        {attribute.unit && <span className="pointer-events-none absolute inset-y-0 start-3 flex max-w-16 items-center truncate text-[0.7rem] text-muted-foreground">{attribute.unit}</span>}
      </div>
    </Field>
  );
}

function BooleanInput({ attribute, value, onChange, error }: { attribute: AttributeDef; value: boolean | null; onChange: (value: boolean | null) => void; error?: string }) {
  const id = useId();
  const choices: [boolean | null, string][] = [[true, "بله"], [false, "خیر"], [null, "نامشخص"]];
  return (
    <div className="min-w-0">
      <p id={id} className="mb-1.5 flex items-center gap-1 text-xs font-semibold">
        {label(attribute)}
        {attribute.isRequired && <span className="text-brand" aria-hidden="true">*</span>}
      </p>
      <div role="radiogroup" aria-labelledby={id} aria-invalid={!!error} className={cn("grid h-10 grid-cols-3 gap-1 rounded-xl border bg-mist/50 p-1", error && "border-danger/60")}>
        {choices.map(([choice, text]) => {
          const active = value === choice;
          return (
            <button
              key={text}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(choice)}
              className={cn("rounded-lg text-xs font-semibold transition-colors", active ? (choice === null ? "bg-white text-foreground shadow-sm" : choice ? "bg-success text-white" : "bg-carbon text-white") : "text-muted-foreground hover:bg-white/70")}
            >
              {text}
            </button>
          );
        })}
      </div>
      {error ? <p role="alert" className="mt-1 text-xs text-danger">{error}</p> : attribute.description ? <p className="mt-1 text-[0.7rem] leading-5 text-muted-foreground">{attribute.description}</p> : null}
    </div>
  );
}

function SelectInput({ attribute, value, onChange, error }: { attribute: AttributeDef; value: number[]; onChange: (value: number[]) => void; error?: string }) {
  const id = useId();
  const [find, setFind] = useState("");
  const long = attribute.options.length > 12;
  const term = find.trim();
  const shown = term ? attribute.options.filter((o) => o.value.includes(term)) : attribute.options;

  function toggle(optionId: number) {
    const on = value.includes(optionId);
    if (attribute.isMultiple) onChange(on ? value.filter((v) => v !== optionId) : [...value, optionId]);
    else onChange(on ? [] : [optionId]);
  }

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p id={id} className="flex items-center gap-1 text-xs font-semibold">
          {label(attribute)}
          {attribute.isRequired && <span className="text-brand" aria-hidden="true">*</span>}
          <span className="font-normal text-muted-foreground">({attribute.isMultiple ? "چند انتخابی" : "یک انتخاب"})</span>
        </p>
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="text-[0.7rem] text-muted-foreground hover:text-danger">
            {attribute.isMultiple ? `${fa(value.length)} انتخاب · پاک کردن` : "پاک کردن"}
          </button>
        )}
      </div>
      <div className={cn("rounded-xl border bg-white p-2", error && "border-danger/60")}>
        {long && (
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="جست‌وجوی گزینه…" aria-label={`جست‌وجو در گزینه‌های ${attribute.name}`} className="h-8 rounded-lg ps-8 text-xs" />
          </div>
        )}
        {attribute.options.length === 0 ? (
          <p className="py-2 text-center text-[0.7rem] text-muted-foreground">این ویژگی هنوز گزینه‌ای ندارد؛ از بخش ویژگی‌های محصول گزینه بسازید.</p>
        ) : (
          <div role={attribute.isMultiple ? "group" : "radiogroup"} aria-labelledby={id} className={cn("flex flex-wrap gap-1.5", long && "max-h-44 overflow-y-auto")}>
            {shown.map((option) => {
              const active = value.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  role={attribute.isMultiple ? "checkbox" : "radio"}
                  aria-checked={active}
                  onClick={() => toggle(option.id)}
                  className={cn("flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors", active ? "border-brand bg-accent font-semibold text-brand" : "bg-white hover:bg-mist")}
                >
                  <span className={cn("grid size-3.5 place-items-center border", attribute.isMultiple ? "rounded-[4px]" : "rounded-full", active ? "border-brand bg-brand text-white" : "border-input")} aria-hidden="true">
                    {active && <Check className="size-2.5" strokeWidth={3} />}
                  </span>
                  {option.value}
                </button>
              );
            })}
            {shown.length === 0 && <p className="w-full py-2 text-center text-[0.7rem] text-muted-foreground">گزینه‌ای پیدا نشد.</p>}
          </div>
        )}
      </div>
      {error ? <p role="alert" className="mt-1 text-xs text-danger">{error}</p> : attribute.description ? <p className="mt-1 text-[0.7rem] leading-5 text-muted-foreground">{attribute.description}</p> : null}
    </div>
  );
}

/** Input for one product attribute, chosen by the attribute type. */
export function AttributeField({ attribute, value = EMPTY_DRAFT, onChange, error }: { attribute: AttributeDef; value?: AttributeDraft; onChange: (value: AttributeDraft) => void; error?: string }) {
  switch (attribute.type) {
    case "TEXT":
      return <TextField label={label(attribute)} required={attribute.isRequired} value={value.text} error={error} maxLength={255} hint={attribute.description || undefined} onChange={(text) => onChange({ ...value, text })} />;
    case "NUMBER":
      return <NumberInput attribute={attribute} value={value.text} error={error} onChange={(text) => onChange({ ...value, text })} />;
    case "CHECKBOX":
      return <BooleanInput attribute={attribute} value={value.bool} error={error} onChange={(bool) => onChange({ ...value, bool })} />;
    case "SELECT":
      return <SelectInput attribute={attribute} value={value.optionIds} error={error} onChange={(optionIds) => onChange({ ...value, optionIds })} />;
  }
}
