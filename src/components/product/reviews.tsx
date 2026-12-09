"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { MessageSquareReply, MessageSquareText, Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Review } from "@/data/types";
import { fa, faRating } from "@/lib/format";
import { submitReview } from "@/server/storefront-actions";
import { fullName } from "@/lib/account";
import { useShop } from "@/lib/store";
import { Stars } from "./rating";

function ReviewForm({ productId }: { productId: number }) {
  const user = useShop((s) => s.user);
  const signedInName = user?.firstName ? fullName(user) : "";
  const [rating, setRating] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const input = { productId, rating, author: String(data.get("author") ?? ""), body: String(data.get("body") ?? ""), website: String(data.get("website") ?? "") };
    const found: Record<string, string> = {};
    if (!rating) found.rating = "لطفاً امتیاز خود را انتخاب کنید.";
    if (input.author.trim().length < 2) found.author = "لطفاً نام خود را وارد کنید.";
    if (input.body.trim().length < 10) found.body = "لطفاً نظر خود را کامل‌تر بنویسید (دست‌کم ۱۰ نویسه).";
    setErrors(found);
    if (Object.keys(found).length) return;

    start(async () => {
      const result = await submitReview(input);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? { _: result.error });
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      form.reset();
      setRating(0);
      setSent(true);
    });
  }

  if (sent) {
    return (
      <div role="status" className="mt-5 rounded-2xl bg-mist p-4 text-xs leading-6">
        <p className="heading text-sm">سپاس از ثبت نظر شما</p>
        <p className="text-muted-foreground">نظر شما پس از بررسی و تأیید منتشر می‌شود.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setSent(false)}>ثبت نظر دیگر</Button>
      </div>
    );
  }

  const error = errors.rating || errors.author || errors.body || errors._;
  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-2.5 rounded-2xl bg-mist p-4">
      <h3 className="heading text-sm">ثبت نظر</h3>
      <div role="radiogroup" aria-label="امتیاز شما" className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="grid size-9 cursor-pointer place-items-center rounded has-focus-visible:outline-2 has-focus-visible:outline-brand">
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${fa(n)} ستاره`} />
            <Star className={cn("size-5", n <= rating ? "fill-star text-star" : "text-input")} />
          </label>
        ))}
      </div>
      {/* remounts once the session is known, so a signed-in buyer's name is filled in */}
      <Input key={signedInName} name="author" defaultValue={signedInName} aria-label="نام شما" placeholder="نام شما" maxLength={100} aria-invalid={!!errors.author} />
      <Textarea name="body" aria-label="متن نظر" placeholder="تجربه‌ی خود از کیفیت، اندازه و بسته‌بندی کالا" maxLength={2000} rows={4} aria-invalid={!!errors.body} className="min-h-24 bg-white text-base sm:text-sm" />
      {/* left empty by people; bots that fill every field are ignored */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "در حال ارسال…" : "ارسال نظر"}</Button>
      <p className="text-[0.7rem] text-muted-foreground">
        نظرها پس از تأیید کارشناسان نمایش داده می‌شوند.
        {user && <> وضعیت دیدگاه‌هایتان را در <Link href="/users/reviews" className="underline">حساب کاربری</Link> ببینید.</>}
      </p>
    </form>
  );
}

export function Reviews({ productId, reviews }: { productId: number; reviews: Review[] }) {
  const average = reviews.length ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 id="reviews-title" className="heading title-section">نظرات خریداران</h2>
        {reviews.length > 0 ? (
          <>
            <div className="mt-4 flex items-center gap-4">
              <span className="heading text-3xl">{faRating(average)}</span>
              <span>
                <Stars value={average} />
                <span className="block text-xs text-muted-foreground">از {fa(reviews.length)} نظر</span>
              </span>
            </div>
            <div className="mt-3 space-y-1">
              {[5, 4, 3, 2, 1].map((n) => {
                const count = reviews.filter((r) => r.rating === n).length;
                return (
                  <div key={n} className="flex items-center gap-2 text-xs">
                    <span className="w-12">{fa(n)} ستاره</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                      <span className="block h-full bg-star" style={{ width: `${(count / reviews.length) * 100}%` }} />
                    </span>
                    <span className="w-4">{fa(count)}</span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="mt-2 text-xs leading-6 text-muted-foreground">تجربه‌ی خود را با دیگر خریداران به اشتراک بگذارید.</p>
        )}
        <ReviewForm productId={productId} />
      </div>

      {reviews.length === 0 && (
        <div className="grid min-h-56 place-items-center self-stretch rounded-2xl border border-dashed p-6 text-center">
          <div>
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-mist text-muted-foreground">
              <MessageSquareText className="size-6" aria-hidden="true" />
            </span>
            <p className="heading mt-3 text-sm">هنوز نظری ثبت نشده است</p>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">اولین نفری باشید که درباره‌ی این محصول نظر می‌دهد.</p>
          </div>
        </div>
      )}
      {reviews.length > 0 && (
        <ul className="self-start">
          {reviews.map((review) => (
            <li key={review.id} className="border-b py-4 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  <span className="text-[0.8125rem] font-semibold">{review.author}</span>
                  {review.city && <span className="text-xs text-muted-foreground">، {review.city}</span>}
                </p>
                <Stars value={review.rating} />
              </div>
              <p className="mt-1 text-[0.8125rem] leading-7 break-words whitespace-pre-line">{review.body}</p>
              <p className="mt-1 text-xs text-muted-foreground">{review.date}</p>
              {review.reply && (
                <div className="mt-3 rounded-xl bg-mist p-3 text-xs leading-6">
                  <p className="mb-0.5 flex items-center gap-1.5 font-semibold text-brand">
                    <MessageSquareReply className="size-3.5" aria-hidden="true" />
                    پاسخ فروشگاه
                  </p>
                  <p className="break-words whitespace-pre-line">{review.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
