"use client";

import { useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/admin/confirm";
import { TextAreaField, TextField } from "@/components/admin/fields";
import { Card } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { ORDER_STATUS, REVENUE_STATUSES, type OrderStatusKey } from "@/lib/admin/order-status";
import { changeOrderStatus, updateOrderMeta } from "../actions";

export function StatusPanel({ id, status, next }: { id: number; status: OrderStatusKey; next: OrderStatusKey[] }) {
  const confirm = useConfirm();
  const { run, pending, errors } = useAction();
  const [target, setTarget] = useState<OrderStatusKey | null>(null);
  const [note, setNote] = useState("");

  if (next.length === 0) {
    return (
      <Card title="وضعیت سفارش">
        <p className="text-xs leading-6 text-muted-foreground">این سفارش در وضعیت نهایی «{ORDER_STATUS[status].label}» است و دیگر تغییر نمی‌کند.</p>
      </Card>
    );
  }

  async function submit() {
    if (!target) return;
    if (target === "CANCELLED") {
      const restock = REVENUE_STATUSES.includes(status);
      const ok = await confirm({
        title: "لغو سفارش",
        description: restock ? "سفارش لغو می‌شود و تعداد کالاها به موجودی انبار برمی‌گردد. بازگرداندن وجه به مشتری را جداگانه انجام دهید." : "سفارش لغو می‌شود و دیگر قابل تغییر نیست.",
        confirmLabel: "لغو سفارش",
      });
      if (!ok) return;
    }
    await run(() => changeOrderStatus({ id, status: target, note }), {
      success: `وضعیت به «${ORDER_STATUS[target].label}» تغییر کرد.`,
      onSuccess: (data) => {
        if (data.oversold) toast.warning("موجودی برخی کالاهای این سفارش کافی نبود و صفر شد. موجودی انبار را بررسی کنید.");
        setTarget(null);
        setNote("");
      },
    });
  }

  return (
    <Card title="تغییر وضعیت" description={`وضعیت فعلی: ${ORDER_STATUS[status].label}`}>
      <div role="radiogroup" aria-label="وضعیت بعدی" className="space-y-1.5">
        {next.map((s) => {
          const active = target === s;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTarget(active ? null : s)}
              className={cn(
                "flex h-11 w-full items-center gap-3 rounded-xl border px-3.5 text-start text-[0.8125rem] transition-colors",
                active ? (s === "CANCELLED" ? "border-danger bg-danger/5 font-semibold text-danger" : "border-brand bg-accent/60 font-semibold") : "hover:bg-mist",
              )}
            >
              <span className={cn("grid size-4.5 shrink-0 place-items-center rounded-full border", active ? (s === "CANCELLED" ? "border-danger bg-danger text-white" : "border-brand bg-brand text-white") : "border-input")}>
                {active && <Check className="size-3" strokeWidth={3} />}
              </span>
              {ORDER_STATUS[s].label}
            </button>
          );
        })}
      </div>
      {target && (
        <div className="mt-4 space-y-3">
          <TextAreaField label="یادداشت (اختیاری)" value={note} onChange={setNote} error={errors.note} maxLength={1000} rows={2} placeholder="مثلاً: ارسال با پست پیشتاز" />
          <Button type="button" variant={target === "CANCELLED" ? "destructive" : "brand"} className="w-full" disabled={pending} onClick={submit}>
            {pending && <LoaderCircle className="animate-spin" />}
            ثبت «{ORDER_STATUS[target].label}»
          </Button>
        </div>
      )}
    </Card>
  );
}

export function OrderMetaForm({ id, trackingCode, adminNote }: { id: number; trackingCode: string; adminNote: string }) {
  const { run, pending, errors } = useAction();
  const [values, setValues] = useState({ trackingCode, adminNote });
  const dirty = values.trackingCode !== trackingCode || values.adminNote !== adminNote;

  return (
    <Card title="ارسال و یادداشت داخلی">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateOrderMeta({ id, ...values }), { success: "ذخیره شد." });
        }}
      >
        <TextField label="کد رهگیری مرسوله" dir="ltr" value={values.trackingCode} error={errors.trackingCode} maxLength={100} onChange={(v) => setValues((s) => ({ ...s, trackingCode: v }))} hint="پس از ثبت، در صفحه‌ی پیگیری سفارش به مشتری نمایش داده می‌شود." />
        <TextAreaField label="یادداشت داخلی" value={values.adminNote} error={errors.adminNote} maxLength={5000} rows={3} onChange={(v) => setValues((s) => ({ ...s, adminNote: v }))} hint="فقط مدیران می‌بینند." />
        <Button type="submit" variant="outline" className="w-full" disabled={pending || !dirty}>
          {pending && <LoaderCircle className="animate-spin" />}
          ذخیره
        </Button>
      </form>
    </Card>
  );
}
