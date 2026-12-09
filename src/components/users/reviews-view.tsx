"use client";

import { useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { MessageSquareReply, MessageSquareText, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Stars } from "@/components/product/rating";
import { Button } from "@/components/ui/button";
import type { AwaitingReview, ReviewView } from "@/lib/account";
import { faDay } from "@/lib/format";
import { deleteReview } from "@/server/account-actions";
import { EmptyPanel, PanelHead } from "./ui";

const STATUS = {
  PENDING: ["در انتظار بررسی", "bg-[#fff4df] text-[#8a5300]"],
  APPROVED: ["منتشرشده", "bg-[#e3f4f2] text-success"],
  REJECTED: ["تأیید نشد", "bg-[#fdecea] text-danger"],
} as const;

function ReviewItem({ review }: { review: ReviewView }) {
  const [pending, start] = useTransition();
  const [label, tone] = STATUS[review.status];
  return (
    <li className={cn("rounded-2xl border p-4", pending && "opacity-60")}>
      <div className="flex gap-3">
        {review.product ? (
          <Link href={`/product/${review.product.slug}`} className="size-14 shrink-0 overflow-hidden rounded-xl bg-mist">
            <Image src={review.product.image} alt="" width={56} height={56} className="size-full object-contain p-1" />
          </Link>
        ) : (
          <span className="size-14 shrink-0 rounded-xl bg-mist" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 flex-1 truncate text-[0.8125rem] font-bold">
              {review.product ? <Link href={`/product/${review.product.slug}`} className="hover:text-brand">{review.product.name}</Link> : "محصولی که دیگر فروخته نمی‌شود"}
            </h3>
            <span className={cn("rounded-full px-2.5 py-0.5 text-[0.65rem] font-bold", tone)}>{label}</span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Stars value={review.rating} />
            {faDay(review.createdAt)}
          </div>
        </div>
      </div>
      <p className="mt-3 text-[0.8125rem] leading-7 break-words whitespace-pre-line">{review.body}</p>
      {review.reply && (
        <div className="mt-3 rounded-xl bg-mist p-3 text-xs leading-6">
          <p className="mb-0.5 flex items-center gap-1.5 font-semibold text-brand">
            <MessageSquareReply className="size-3.5" aria-hidden="true" />
            پاسخ فروشگاه
          </p>
          <p className="break-words whitespace-pre-line">{review.reply}</p>
        </div>
      )}
      {review.status !== "APPROVED" && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          className="mt-2 -ms-2 text-danger hover:text-danger"
          onClick={() =>
            start(async () => {
              const result = await deleteReview({ id: review.id });
              if (result.ok) toast.success("دیدگاه حذف شد");
              else toast.error(result.error);
            })
          }
        >
          <Trash2 />
          حذف دیدگاه
        </Button>
      )}
    </li>
  );
}

export function ReviewsView({ reviews, awaiting }: { reviews: ReviewView[]; awaiting: AwaitingReview[] }) {
  return (
    <div>
      <PanelHead title="دیدگاه‌های من" text="دیدگاه‌هایی که درباره‌ی محصولات نوشته‌اید و پاسخ فروشگاه به آن‌ها." />

      {awaiting.length > 0 && (
        <section aria-labelledby="awaiting-title" className="mb-7">
          <h2 id="awaiting-title" className="heading mb-3 text-sm">منتظر دیدگاه شما</h2>
          <ul className="no-scrollbar -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            {awaiting.map((item) => (
              <li key={item.productId} className="w-40 shrink-0 snap-start">
                <Link href={`/product/${item.slug}#reviews`} className="group flex h-full flex-col rounded-2xl border p-3 transition-colors hover:border-input">
                  <span className="block aspect-square overflow-hidden rounded-xl bg-mist">
                    <Image src={item.image} alt="" width={140} height={140} className="size-full object-contain p-2 transition-transform group-hover:scale-105" />
                  </span>
                  <span className="mt-2 line-clamp-2 text-xs font-semibold">{item.name}</span>
                  <span className="mt-auto flex items-center gap-1 pt-2 text-xs font-bold text-brand">
                    <Star className="size-3.5" aria-hidden="true" />
                    امتیاز بدهید
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviews.length ? (
        <ul className="grid gap-3 xl:grid-cols-2">
          {reviews.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </ul>
      ) : (
        <EmptyPanel icon={MessageSquareText} title="هنوز دیدگاهی ننوشته‌اید" text="تجربه‌تان از کالاهایی که خریده‌اید به خریداران دیگر کمک می‌کند انتخاب بهتری داشته باشند." href={awaiting[0] ? `/product/${awaiting[0].slug}#reviews` : "/shop"} action={awaiting[0] ? "نوشتن اولین دیدگاه" : "دیدن محصولات"} />
      )}
    </div>
  );
}
