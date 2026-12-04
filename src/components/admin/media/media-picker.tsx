"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, GripVertical, ImagePlus, Images, Replace, Star, Trash2, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { fa } from "@/lib/format";
import type { MediaItem, MediaKind } from "@/lib/media";
import { MediaLibrary, MediaPreview } from "./media-library";

export function MediaPickerDialog({
  open,
  onOpenChange,
  multiple,
  accept = "IMAGE",
  onPick,
  title,
  initialSelected,
  allowEmpty,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  multiple?: boolean;
  accept?: MediaKind;
  onPick: (items: MediaItem[]) => void;
  title?: string;
  /** Files already in the field: shown ticked, so they can be unticked here too */
  initialSelected?: MediaItem[];
  /** Confirming with nothing ticked clears the field */
  allowEmpty?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[55] bg-carbon/50 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-2 z-[55] flex flex-col overflow-hidden rounded-3xl bg-white shadow-2xl outline-none sm:inset-6 lg:inset-x-[6vw] lg:inset-y-[5vh] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]">
          <header className="flex h-14 shrink-0 items-center justify-between border-b px-5">
            <Dialog.Title className="heading text-sm">{title ?? (multiple ? "انتخاب از رسانه" : "انتخاب فایل از رسانه")}</Dialog.Title>
            <Dialog.Description className="sr-only">از فایل‌های بارگذاری‌شده انتخاب کنید یا فایل جدید بارگذاری کنید.</Dialog.Description>
            <Dialog.Close className="grid size-9 place-items-center rounded-xl hover:bg-mist" aria-label="بستن"><X className="size-4.5" /></Dialog.Close>
          </header>
          {open && (
            <MediaLibrary
              mode="pick"
              multiple={multiple}
              accept={accept}
              initialSelected={initialSelected}
              allowEmpty={allowEmpty}
              className="min-h-0 flex-1 rounded-none border-0"
              onCancel={() => onOpenChange(false)}
              onPick={(items) => {
                onPick(items);
                onOpenChange(false);
              }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const checker = "bg-[repeating-conic-gradient(#f6f7f8_0_25%,#fff_0_50%)] bg-[length:14px_14px]";

/** One image (category image, brand logo, post cover…). Change and remove are always visible. */
export function ImageField({ label, hint, value, onChange, error, aspect = "aspect-[4/3]" }: { label: string; hint?: string; value: MediaItem | null; onChange: (value: MediaItem | null) => void; error?: string; aspect?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0">
      <p className="mb-1.5 text-xs font-semibold">{label}</p>
      {value ? (
        <div className={cn("overflow-hidden rounded-xl border bg-white", error && "border-danger/50")}>
          <button type="button" onClick={() => setOpen(true)} className={cn("block w-full", checker, aspect)} aria-label={`تغییر ${label}`} title="برای تغییر کلیک کنید">
            <MediaPreview item={value} className="p-2" />
          </button>
          <div className="border-t bg-mist/40 p-1.5">
            <p className="mb-1.5 truncate px-1 text-[0.65rem] text-muted-foreground" dir="ltr" title={value.filename}>{value.filename}</p>
            <div className="grid grid-cols-2 gap-1.5">
              <Button type="button" size="sm" variant="outline" className="h-8 bg-white px-2" onClick={() => setOpen(true)}><Replace />تغییر</Button>
              <Button type="button" size="sm" variant="outline" className="h-8 bg-white px-2 text-danger hover:bg-danger/10 hover:text-danger" onClick={() => onChange(null)}><Trash2 />حذف</Button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={cn("flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-muted-foreground transition-colors hover:border-brand/40 hover:bg-accent/30 hover:text-foreground", aspect, error && "border-danger/50")}>
          <ImagePlus className="size-6" aria-hidden="true" />
          <span className="text-xs font-semibold">انتخاب از رسانه</span>
        </button>
      )}
      {error ? <p role="alert" className="mt-1 text-xs text-danger">{error}</p> : hint ? <p className="mt-1 text-[0.7rem] text-muted-foreground">{hint}</p> : null}
      <MediaPickerDialog open={open} onOpenChange={setOpen} initialSelected={value ? [value] : []} allowEmpty onPick={([item]) => onChange(item ?? null)} />
    </div>
  );
}

/** Ordered image gallery; the first image is the cover. Every action is visible on each tile. */
export function GalleryField({ label, hint, value, onChange, error, max = 20 }: { label: string; hint?: string; value: MediaItem[]; onChange: (value: MediaItem[]) => void; error?: string; max?: number }) {
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const iconButton = "grid size-7 place-items-center rounded-lg transition-colors hover:bg-white disabled:pointer-events-none disabled:opacity-30";

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold">
          {label} <span className="font-normal text-muted-foreground">· {fa(value.length)} از {fa(max)}</span>
        </p>
        {value.length > 0 && (
          <span className="flex gap-1.5">
            <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => setOpen(true)}><Images />انتخاب از رسانه</Button>
            <Button type="button" size="sm" variant="ghost" className="h-8 text-danger hover:bg-danger/10 hover:text-danger" onClick={() => onChange([])}><Trash2 />حذف همه</Button>
          </span>
        )}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.75rem,1fr))] gap-2.5">
        {value.map((item, i) => {
          const cover = i === 0;
          return (
            <li
              key={item.id}
              draggable
              onDragStart={(e) => {
                setDragging(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                if (dragging === null) return;
                e.preventDefault();
                setOver(i);
              }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging !== null) move(dragging, i);
                setDragging(null);
                setOver(null);
              }}
              onDragEnd={() => {
                setDragging(null);
                setOver(null);
              }}
              className={cn(
                "flex flex-col overflow-hidden rounded-xl border bg-white transition-[box-shadow,opacity]",
                cover && "border-brand/60 ring-2 ring-brand/30",
                dragging === i && "opacity-40",
                over === i && dragging !== i && "ring-2 ring-carbon",
              )}
            >
              <div className={cn("relative aspect-square cursor-grab active:cursor-grabbing", checker)}>
                <MediaPreview item={item} className="p-1.5" />
                <span className={cn("absolute top-1.5 start-1.5 flex h-5 items-center gap-1 rounded-md px-1.5 text-[0.6rem] font-bold", cover ? "bg-brand text-white" : "bg-white/95 text-foreground shadow-sm")}>
                  {cover ? <><Star className="size-2.5 fill-current" aria-hidden="true" />کاور</> : fa(i + 1)}
                </span>
                <GripVertical className="absolute top-1.5 end-1 size-4 text-muted-foreground/70" aria-hidden="true" />
              </div>
              <div className="flex items-center justify-between gap-0.5 border-t bg-mist/50 p-1">
                <span className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => move(i, 0)}
                    disabled={cover}
                    aria-label={cover ? "تصویر کاور فعلی" : "انتخاب به‌عنوان کاور"}
                    title={cover ? "تصویر کاور" : "انتخاب به‌عنوان کاور"}
                    className={cn(iconButton, "disabled:opacity-100", cover ? "text-brand" : "text-muted-foreground hover:text-brand")}
                  >
                    <Star className={cn("size-3.5", cover && "fill-current")} />
                  </button>
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="جابه‌جایی به قبل" title="جابه‌جایی به قبل" className={iconButton}><ArrowRight className="size-3.5" /></button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === value.length - 1} aria-label="جابه‌جایی به بعد" title="جابه‌جایی به بعد" className={iconButton}><ArrowLeft className="size-3.5" /></button>
                </span>
                <button type="button" onClick={() => onChange(value.filter((x) => x.id !== item.id))} aria-label="حذف از گالری" title="حذف از گالری" className={cn(iconButton, "text-danger hover:bg-danger/10")}><Trash2 className="size-3.5" /></button>
              </div>
            </li>
          );
        })}
        {value.length < max && (
          <li>
            <button type="button" onClick={() => setOpen(true)} className={cn("flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-muted-foreground transition-colors hover:border-brand/40 hover:bg-accent/30 hover:text-foreground", error && "border-danger/50")}>
              <ImagePlus className="size-6" aria-hidden="true" />
              <span className="text-xs font-semibold">افزودن تصویر</span>
            </button>
          </li>
        )}
      </ul>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">{error}</p>
      ) : (
        <p className="mt-2 text-[0.7rem] leading-5 text-muted-foreground">
          {value.length > 1 && "با ستاره تصویر کاور را عوض کنید و برای تغییر ترتیب، تصویرها را بکشید یا از پیکان‌ها استفاده کنید. "}
          {hint}
        </p>
      )}
      <MediaPickerDialog
        open={open}
        onOpenChange={setOpen}
        multiple
        allowEmpty
        initialSelected={value}
        onPick={(items) => {
          // keep the current order for images that stay, add new ones at the end
          const picked = new Set(items.map((i) => i.id));
          const kept = value.filter((v) => picked.has(v.id));
          const known = new Set(kept.map((v) => v.id));
          onChange([...kept, ...items.filter((i) => !known.has(i.id))].slice(0, max));
        }}
      />
    </div>
  );
}
