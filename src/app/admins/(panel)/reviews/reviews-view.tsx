"use client";

import { useState } from "react";
import { Check, ExternalLink, MessageSquareReply, Star, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/admin/confirm";
import { TextAreaField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { IconAction, RowActions } from "@/components/admin/row-actions";
import { FilterSelect, FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader, Thumb, type Tone } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate } from "@/lib/format";
import { deleteReviews, setReviewsStatus, updateReview } from "./actions";

export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ReviewRow {
  id: number;
  authorName: string;
  city: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  adminReply: string;
  createdAt: number;
  product: { id: number; name: string; slug: string; image: string | null };
}

const STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "در انتظار بررسی", tone: "warning" },
  APPROVED: { label: "تأییدشده", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
};

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${fa(value)} از ۵ ستاره`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn("size-3.5", i <= value ? "fill-[#f5a524] text-[#f5a524]" : "fill-mist text-border")} aria-hidden="true" />
      ))}
    </span>
  );
}

function ReviewDialog({ review, open, onClose }: { review: ReviewRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(review ? { status: review.status, body: review.body, adminReply: review.adminReply } : { status: "PENDING" as ReviewStatus, body: "", adminReply: "" });
  if (!review) return null;

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`نظر ${review.authorName}`}
      description={faDate(review.createdAt)}
      pending={pending}
      onSubmit={() => run(() => updateReview({ id: review.id, ...values }), { success: "نظر ذخیره شد.", onSuccess: onClose })}
    >
      <a href={`/product/${review.product.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl border bg-mist/40 p-2 pe-3 transition-colors hover:bg-mist">
        <Thumb src={review.product.image} className="size-11 bg-white" />
        <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold">{review.product.name}</span>
        <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </a>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.8125rem]">
          <span className="font-semibold">{review.authorName}</span>
          {review.city && <span className="text-muted-foreground"> · {review.city}</span>}
        </p>
        <Stars value={review.rating} />
      </div>

      <TextAreaField label="متن نظر" value={values.body} error={errors.body} rows={5} maxLength={5000} onChange={(v) => set("body", v)} hint="فقط برای اصلاح نگارشی یا حذف اطلاعات شخصی ویرایش کنید." />

      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold">وضعیت</legend>
        <div role="radiogroup" className="grid grid-cols-3 gap-1 rounded-xl bg-mist p-1">
          {(Object.keys(STATUS) as ReviewStatus[]).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={values.status === s}
              onClick={() => set("status", s)}
              className={cn("h-9 rounded-lg text-xs font-semibold transition-colors", values.status === s ? "bg-white shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {STATUS[s].label}
            </button>
          ))}
        </div>
      </fieldset>

      <TextAreaField label="پاسخ فروشگاه" value={values.adminReply} error={errors.adminReply} rows={3} maxLength={3000} placeholder="پاسخی که زیر این نظر در صفحه‌ی محصول نمایش داده می‌شود…" onChange={(v) => set("adminReply", v)} hint="اختیاری. فقط برای نظرهای تأییدشده نمایش داده می‌شود." />
    </FormDialog>
  );
}

export function ReviewsView({ rows, page, pages, total, counts }: { rows: ReviewRow[]; page: number; pages: number; total: number; counts: Record<ReviewStatus | "all", number> }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState<number[]>([]);
  const [viewing, setViewing] = useState<ReviewRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  const all = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  const openDialog = (review: ReviewRow) => {
    setViewing(review);
    setKey((k) => k + 1);
    setOpen(true);
  };

  const setStatus = (ids: number[], status: ReviewStatus) =>
    run(() => setReviewsStatus({ ids, status }), { success: status === "APPROVED" ? "تأیید شد." : status === "REJECTED" ? "رد شد." : "به صف بررسی برگشت.", onSuccess: () => setSelected((s) => s.filter((id) => !ids.includes(id))) });

  async function remove(ids: number[]) {
    const ok = await confirm({ title: ids.length > 1 ? `حذف ${fa(ids.length)} نظر` : "حذف نظر", description: "نظرهای حذف‌شده قابل بازیابی نیستند و امتیاز محصول دوباره محاسبه می‌شود.", confirmLabel: "حذف" });
    if (ok) await run(() => deleteReviews({ ids }), { success: "حذف شد.", onSuccess: () => setSelected([]) });
  }

  return (
    <>
      <PageHeader title="نظرات محصولات" description="نظرها پس از تأیید در صفحه‌ی محصول نمایش داده می‌شوند و در امتیاز آن حساب می‌شوند." />
      <div className="mb-4">
        <FilterTabs
          param="status"
          options={[
            { value: "", label: "همه", count: counts.all },
            ...(Object.keys(STATUS) as ReviewStatus[]).map((s) => ({ value: s, label: STATUS[s].label, count: counts[s] })),
          ]}
        />
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar>
          <SearchBox placeholder="نام، متن نظر یا محصول…" className="min-w-0 flex-1" />
          <FilterSelect param="rating" label="همه‌ی امتیازها" options={[5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: `${fa(r)} ستاره` }))} />
        </Toolbar>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent/40 px-4 py-2.5 text-xs sm:px-5">
            <span className="font-semibold">{fa(selected.length)} نظر انتخاب شده</span>
            <div className="ms-auto flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => setStatus(selected, "APPROVED")}><Check />تأیید</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => setStatus(selected, "REJECTED")}><X />رد</Button>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(selected)}>حذف</Button>
            </div>
          </div>
        )}
        {rows.length === 0 ? (
          <EmptyState icon={Star} title="نظری پیدا نشد" text="نظرهای مشتریان پس از ثبت در صفحه‌ی محصول اینجا برای بررسی می‌آیند." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="w-10"><Checkbox checked={all} onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])} aria-label="انتخاب همه" /></Th>
                <Th>نظر</Th>
                <Th>محصول</Th>
                <Th>وضعیت</Th>
                <Th className="w-36"><span className="sr-only">عملیات</span></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((review) => (
                <Tr key={review.id} className={cn(selected.includes(review.id) && "bg-accent/30")}>
                  <Td className="align-top"><Checkbox checked={selected.includes(review.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, review.id] : s.filter((x) => x !== review.id)))} aria-label={`انتخاب نظر ${review.authorName}`} /></Td>
                  <Td className="max-w-xl align-top">
                    <button type="button" onClick={() => openDialog(review)} className="block w-full text-start">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[0.8125rem] font-semibold">{review.authorName}</span>
                        {review.city && <span className="text-[0.7rem] text-muted-foreground">{review.city}</span>}
                        <Stars value={review.rating} />
                      </span>
                      <span className="mt-1 line-clamp-2 text-[0.8125rem] leading-6 text-foreground/80">{review.body}</span>
                      <span className="mt-1 flex items-center gap-2 text-[0.68rem] text-muted-foreground">
                        {faDate(review.createdAt)}
                        {review.adminReply && <span className="inline-flex items-center gap-1 text-brand"><MessageSquareReply className="size-3" aria-hidden="true" />پاسخ داده شده</span>}
                      </span>
                    </button>
                  </Td>
                  <Td className="align-top">
                    <a href={`/product/${review.product.slug}`} target="_blank" rel="noreferrer" className="flex max-w-60 items-center gap-2 hover:text-brand">
                      <Thumb src={review.product.image} className="size-9" />
                      <span className="line-clamp-2 text-xs">{review.product.name}</span>
                    </a>
                  </Td>
                  <Td className="align-top"><Badge tone={STATUS[review.status].tone} dot>{STATUS[review.status].label}</Badge></Td>
                  <Td className="align-top">
                    <RowActions onEdit={() => openDialog(review)} onDelete={() => remove([review.id])}>
                      {review.status !== "APPROVED" && <IconAction label="تأیید" icon={Check} disabled={pending} onClick={() => setStatus([review.id], "APPROVED")} />}
                      {review.status !== "REJECTED" && <IconAction label="رد" icon={X} disabled={pending} onClick={() => setStatus([review.id], "REJECTED")} />}
                    </RowActions>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
      <ReviewDialog key={key} review={viewing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
