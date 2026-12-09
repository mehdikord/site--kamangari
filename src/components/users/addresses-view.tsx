"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { AddressView, LocationProvince } from "@/lib/account";
import { faText } from "@/lib/format";
import { deleteAddress, setDefaultAddress } from "@/server/account-actions";
import { AddressDialog, type Self } from "./address-form";
import { EmptyPanel, PanelHead } from "./ui";

function AddressCard({ address, onEdit }: { address: AddressView; onEdit: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    start(async () => {
      const result = await action();
      if (result.ok) toast.success(success);
      else toast.error(result.error);
      setConfirming(false);
    });

  return (
    <article className={cn("flex h-full flex-col rounded-2xl border bg-white p-4 transition-colors", address.isDefault && "border-carbon", pending && "opacity-60")}>
      <div className="flex items-center gap-2">
        <span className={cn("grid size-9 place-items-center rounded-xl", address.isDefault ? "bg-carbon text-flare" : "bg-mist text-muted-foreground")}>
          <MapPin className="size-4.5" aria-hidden="true" />
        </span>
        <h3 className="flex-1 text-[0.8125rem] font-bold">{address.title || `${address.city}`}</h3>
        {address.isDefault && <span className="rounded-full bg-carbon px-2.5 py-0.5 text-[0.65rem] font-bold text-white">پیش‌فرض</span>}
      </div>
      <p className="mt-3 text-[0.8125rem] leading-7">
        {address.province}، {address.city}، {address.address}
      </p>
      <dl className="mt-2 mb-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <dt>گیرنده</dt>
        <dd className="text-foreground">{address.receiverFirstName} {address.receiverLastName}</dd>
        <dt>موبایل</dt>
        <dd dir="ltr" className="text-end text-foreground">{faText(address.receiverMobile)}</dd>
        <dt>کد پستی</dt>
        <dd dir="ltr" className="text-end text-foreground">{faText(address.postalCode)}</dd>
      </dl>

      <div className="mt-auto flex flex-wrap items-center gap-1 border-t pt-3 text-xs">
        <AnimatePresence mode="wait" initial={false}>
          {confirming ? (
            <motion.div key="confirm" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex w-full items-center gap-2">
              <span className="flex-1 font-semibold text-danger">این نشانی حذف شود؟</span>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => run(() => deleteAddress({ id: address.id }), "نشانی حذف شد")}>حذف</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>انصراف</Button>
            </motion.div>
          ) : (
            <motion.div key="actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex w-full items-center gap-1">
              <Button size="sm" variant="ghost" onClick={onEdit}><Pencil />ویرایش</Button>
              <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => setConfirming(true)}><Trash2 />حذف</Button>
              {!address.isDefault && (
                <Button size="sm" variant="ghost" className="ms-auto" disabled={pending} onClick={() => run(() => setDefaultAddress({ id: address.id }), "نشانی پیش‌فرض تغییر کرد")}>
                  <Star />
                  پیش‌فرض کن
                </Button>
              )}
              {address.isDefault && (
                <span className="ms-auto flex items-center gap-1 text-success"><Check className="size-3.5" aria-hidden="true" />برای سفارش بعدی انتخاب می‌شود</span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </article>
  );
}

export function AddressesView({ addresses, locations, self, openNew }: { addresses: AddressView[]; locations: LocationProvince[]; self: Self; openNew: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AddressView | null>(null);
  const [open, setOpen] = useState(openNew);

  const openForm = (address: AddressView | null) => {
    setEditing(address);
    setOpen(true);
  };

  return (
    <div>
      <PanelHead title="نشانی‌ها" text="هنگام ثبت سفارش، یکی از این نشانی‌ها را انتخاب می‌کنید و دیگر لازم نیست چیزی تایپ کنید.">
        {addresses.length > 0 && (
          <Button variant="brand" className="h-10 rounded-xl" onClick={() => openForm(null)}>
            <Plus />
            نشانی جدید
          </Button>
        )}
      </PanelHead>

      {addresses.length ? (
        <motion.ul layout className="grid gap-3 md:grid-cols-2">
          <AnimatePresence initial={false}>
            {addresses.map((address) => (
              <motion.li key={address.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }}>
                <AddressCard address={address} onEdit={() => openForm(address)} />
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <EmptyPanel icon={MapPin} title="هنوز نشانی ذخیره نکرده‌اید" text="یک بار نشانی را ثبت کنید تا در سفارش‌های بعدی فقط انتخابش کنید." action="افزودن نشانی" onAction={() => openForm(null)} />
      )}

      <AddressDialog
        key={editing?.id ?? "new"}
        open={open}
        onOpenChange={(value) => {
          setOpen(value);
          if (!value && openNew) router.replace("/users/addresses", { scroll: false });
        }}
        address={editing}
        locations={locations}
        self={self}
        onSaved={() => {
          toast.success(editing ? "نشانی به‌روز شد" : "نشانی ذخیره شد");
          setOpen(false);
        }}
      />
    </div>
  );
}
