"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CircleX } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { faDate, faText } from "@/lib/format";
import { TRACK_STAGES } from "@/lib/order-view";
import { useShop } from "@/lib/store";
import { trackOrder } from "@/server/storefront-actions";

type Tracked = Extract<Awaited<ReturnType<typeof trackOrder>>, { ok: true }>["data"];

export function TrackView() {
  const saved = useShop((s) => s.customer?.mobile ?? "");
  const initial = useSearchParams().get("code") ?? "";
  const [code, setCode] = useState<string | null>(null);
  const [mobile, setMobile] = useState("");
  const [result, setResult] = useState<Tracked | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const codeValue = code ?? initial;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    start(async () => {
      const response = await trackOrder({ code: codeValue, mobile: mobile || saved });
      if (!response.ok) {
        setResult(null);
        setError(Object.values(response.fieldErrors ?? {})[0] ?? response.error);
        return;
      }
      setResult(response.data);
    });
  }

  const stage = result?.stage ?? -1;
  return (
    <div className="shell grid gap-6 py-5 lg:grid-cols-2 lg:py-7">
      <form className="self-start rounded-2xl border p-4" onSubmit={submit} noValidate>
        <label htmlFor="track-code" className="mb-1.5 block text-xs font-semibold">شماره‌ی سفارش</label>
        <Input id="track-code" dir="ltr" value={codeValue} onChange={(e) => setCode(e.target.value)} placeholder="KM-12345678" required maxLength={20} />
        <label htmlFor="track-mobile" className="mt-3 mb-1.5 block text-xs font-semibold">موبایل ثبت‌شده در سفارش</label>
        <Input id="track-mobile" dir="ltr" type="tel" inputMode="tel" autoComplete="tel" value={mobile} placeholder={saved ? faText(saved) : "۰۹۱۲۱۲۳۴۵۶۷"} onChange={(e) => setMobile(e.target.value)} />
        {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
        <Button type="submit" size="lg" variant="brand" className="mt-3 w-full" disabled={pending}>{pending ? "در حال جست‌وجو…" : "پیگیری"}</Button>
      </form>

      <div aria-live="polite">
        {!result ? (
          <p className="text-xs leading-6 text-muted-foreground">شماره‌ی سفارش در فاکتور و پیامک تأیید آمده است. برای حفظ حریم خصوصی، موبایل ثبت‌شده در سفارش هم لازم است.</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-mist p-3 text-xs">
              <span>
                سفارش <span dir="ltr" className="font-bold">{result.code}</span>
                <span className="block text-muted-foreground">{faDate(result.createdAt)} · {result.shippingName}</span>
              </span>
              <span className="font-bold">{result.label}</span>
            </div>
            {result.trackingCode && (
              <p className="text-xs">کد رهگیری مرسوله: <span dir="ltr" className="font-bold">{faText(result.trackingCode)}</span></p>
            )}
            {stage < 0 ? (
              <p className="flex items-center gap-2 text-sm font-semibold text-danger">
                <CircleX className="size-5" aria-hidden="true" />
                این سفارش لغو شده است.
              </p>
            ) : (
              <ol>
                {TRACK_STAGES.map((label, i) => {
                  const reached = i <= stage;
                  return (
                    <li key={label} aria-current={i === stage ? "step" : undefined} className="relative flex items-center gap-3 pb-6 last:pb-0">
                      {i < TRACK_STAGES.length - 1 && <span className={cn("absolute start-4 top-8 bottom-0 w-px", i < stage ? "bg-success" : "bg-input")} />}
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", reached ? "bg-success text-white" : "bg-secondary")}>
                        {reached && <Check className="size-4" />}
                      </span>
                      <span className={cn("text-[0.8125rem] font-semibold", !reached && "text-muted-foreground")}>
                        {label}
                        {i === 1 && result.status === "FAILED" && <span className="block text-xs font-normal text-danger">پرداخت ناموفق بود</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
