"use client";

import { LoaderCircle, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

/**
 * Modal create/edit form for small records (categories, brands, coupons…).
 * Submitting runs `onSubmit`; the caller closes the dialog when the action succeeds.
 */
export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  pending,
  submitLabel = "ذخیره",
  cancelLabel = "انصراف",
  size = "md",
  footerStart,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  onSubmit: () => void;
  pending?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  size?: "sm" | "md" | "lg";
  footerStart?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => !pending && onOpenChange(value)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-carbon/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            // focus the first field rather than the close button
            const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select");
            if (first) {
              e.preventDefault();
              first.focus();
            }
          }}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col rounded-t-3xl bg-white shadow-2xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl",
            "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 sm:data-[state=open]:slide-in-from-bottom-2 sm:data-[state=open]:zoom-in-[0.98] data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
            size === "sm" ? "sm:max-w-md" : size === "lg" ? "sm:max-w-3xl" : "sm:max-w-xl",
          )}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!pending) onSubmit();
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <header className="flex items-start gap-3 border-b px-5 pt-5 pb-4 sm:px-6">
              <div className="min-w-0 flex-1">
                <Dialog.Title className="heading text-base">{title}</Dialog.Title>
                {description ? <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">{description}</Dialog.Description> : <Dialog.Description className="sr-only">فرم</Dialog.Description>}
              </div>
              <Dialog.Close asChild>
                <button type="button" disabled={pending} className="-me-1.5 -mt-1 grid size-9 place-items-center rounded-xl text-muted-foreground hover:bg-mist hover:text-foreground" aria-label="بستن">
                  <X className="size-4.5" />
                </button>
              </Dialog.Close>
            </header>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            <footer className="flex items-center gap-2 border-t bg-mist/40 px-5 py-3.5 sm:px-6">
              <div className="me-auto">{footerStart}</div>
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={pending}>{cancelLabel}</Button>
              </Dialog.Close>
              <Button type="submit" variant="brand" disabled={pending} className="min-w-24">
                {pending && <LoaderCircle className="animate-spin" />}
                {submitLabel}
              </Button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
