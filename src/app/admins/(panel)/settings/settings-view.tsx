"use client";

import { useState } from "react";
import { Globe, LoaderCircle, MessageCircle, Phone, Search, ShoppingCart, Store } from "lucide-react";
import { Tabs } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { NumberField, SwitchField, TextAreaField, TextField } from "@/components/admin/fields";
import { Card, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { MESSENGERS, type SettingsKey, type SiteSettings } from "@/lib/settings";
import { saveSettings } from "./actions";

const SECTIONS: { key: SettingsKey; label: string; description: string; icon: typeof Store }[] = [
  { key: "general", label: "فروشگاه", description: "نام، شعار و متن‌های عمومی سایت", icon: Store },
  { key: "contact", label: "اطلاعات تماس", description: "تلفن، ایمیل، نشانی و ساعت کاری", icon: Phone },
  { key: "messengers", label: "شبکه‌های اجتماعی", description: "پیوند پیام‌رسان‌ها در سربرگ و پابرگ", icon: MessageCircle },
  { key: "commerce", label: "فروش و ارسال", description: "قواعد سبد خرید و ارسال", icon: ShoppingCart },
  { key: "seo", label: "سئو و نمایه‌سازی", description: "عنوان، توضیح متا و موتورهای جست‌وجو", icon: Search },
];

/** One settings group: its own form state, dirty flag and save button. */
function useSection<K extends SettingsKey>(key: K, initial: SiteSettings[K]) {
  const { run, pending, errors } = useAction();
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);
  const save = () =>
    run(() => saveSettings({ key, value } as Parameters<typeof saveSettings>[0]), {
      success: "تنظیمات ذخیره شد.",
      onSuccess: () => setSaved(value),
    });
  const err = (field: string) => errors[`value.${field}`];
  return { value, setValue, dirty, pending, save, err, errors };
}

function SectionForm({ title, description, dirty, pending, onSave, children }: { title: string; description: string; dirty: boolean; pending: boolean; onSave: () => void; children: React.ReactNode }) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending) onSave();
      }}
    >
      <Card title={title} description={description} bodyClassName="space-y-4">
        {children}
        <div className="flex items-center justify-end gap-3 border-t pt-4">
          {dirty && <span className="text-xs text-muted-foreground">تغییرات ذخیره‌نشده دارید.</span>}
          <Button type="submit" variant="brand" disabled={pending || !dirty} className="min-w-28">
            {pending && <LoaderCircle className="animate-spin" />}
            ذخیره‌ی تغییرات
          </Button>
        </div>
      </Card>
    </form>
  );
}

function GeneralSection({ initial }: { initial: SiteSettings["general"] }) {
  const s = useSection("general", initial);
  const set = (field: keyof SiteSettings["general"]) => (v: string) => s.setValue((cur) => ({ ...cur, [field]: v }));
  return (
    <SectionForm title="فروشگاه" description="این متن‌ها در سربرگ، پابرگ و عنوان صفحه‌ها استفاده می‌شوند." dirty={s.dirty} pending={s.pending} onSave={s.save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="نام فروشگاه" required value={s.value.name} onChange={set("name")} error={s.err("name")} maxLength={100} />
        <TextField label="نام کوتاه" required value={s.value.shortName} onChange={set("shortName")} error={s.err("shortName")} maxLength={50} hint="در لوگو و جاهای کم‌جا." />
      </div>
      <TextField label="شعار" value={s.value.slogan} onChange={set("slogan")} error={s.err("slogan")} maxLength={150} />
      <TextAreaField label="معرفی کوتاه" value={s.value.intro} onChange={set("intro")} error={s.err("intro")} maxLength={500} hint="در پابرگ و توضیح پیش‌فرض صفحه‌ی اصلی." />
      <TextAreaField label="هشدار سلامت" value={s.value.healthWarning} onChange={set("healthWarning")} error={s.err("healthWarning")} maxLength={500} hint="هشدار قانونی که در همه‌ی صفحه‌ها نمایش داده می‌شود." />
      <TextField label="خط مشاوره‌ی ترک" value={s.value.quitLine} onChange={set("quitLine")} error={s.err("quitLine")} maxLength={300} />
    </SectionForm>
  );
}

function ContactSection({ initial }: { initial: SiteSettings["contact"] }) {
  const s = useSection("contact", initial);
  const set = (field: keyof SiteSettings["contact"]) => (v: string) => s.setValue((cur) => ({ ...cur, [field]: v }));
  return (
    <SectionForm title="اطلاعات تماس" description="در صفحه‌ی تماس، پابرگ و فاکتورها نمایش داده می‌شود." dirty={s.dirty} pending={s.pending} onSave={s.save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="تلفن ثابت" dir="ltr" value={s.value.phone} onChange={set("phone")} error={s.err("phone")} maxLength={30} placeholder="021-12345678" />
        <TextField label="موبایل" dir="ltr" value={s.value.mobile} onChange={set("mobile")} error={s.err("mobile")} maxLength={30} placeholder="0912-000-0000" />
      </div>
      <TextField label="ایمیل" type="email" dir="ltr" value={s.value.email} onChange={set("email")} error={s.err("email")} maxLength={150} />
      <TextAreaField label="نشانی" value={s.value.address} onChange={set("address")} error={s.err("address")} maxLength={300} rows={2} />
      <TextField label="ساعت کاری" value={s.value.hours} onChange={set("hours")} error={s.err("hours")} maxLength={150} />
    </SectionForm>
  );
}

function MessengersSection({ initial }: { initial: SiteSettings["messengers"] }) {
  // every known messenger gets a row; stored order and values win
  const rows = MESSENGERS.map((m) => initial.find((x) => x.id === m.id) ?? { id: m.id, href: "", handle: "" });
  const s = useSection("messengers", rows);
  const update = (index: number, field: "href" | "handle", v: string) => s.setValue((cur) => cur.map((row, i) => (i === index ? { ...row, [field]: v } : row)));
  return (
    <SectionForm title="شبکه‌های اجتماعی" description="پیام‌رسان‌هایی که نشانی ندارند در سایت نمایش داده نمی‌شوند." dirty={s.dirty} pending={s.pending} onSave={s.save}>
      <div className="divide-y rounded-2xl border">
        {s.value.map((row, i) => {
          const label = MESSENGERS.find((m) => m.id === row.id)?.label ?? row.id;
          return (
            <div key={row.id} className="grid items-start gap-3 p-4 sm:grid-cols-[7rem_minmax(0,1.3fr)_minmax(0,1fr)]">
              <div className="flex items-center gap-2 pt-2 sm:pt-7">
                <span className={cn("size-2 rounded-full", row.href ? "bg-success" : "bg-border")} aria-hidden="true" />
                <span className="text-[0.8125rem] font-semibold">{label}</span>
              </div>
              <TextField label="نشانی" dir="ltr" value={row.href} onChange={(v) => update(i, "href", v)} error={s.errors[`value.${i}.href`]} maxLength={300} placeholder="https://" />
              <TextField label="متن نمایشی" value={row.handle} onChange={(v) => update(i, "handle", v)} error={s.errors[`value.${i}.handle`]} maxLength={100} />
            </div>
          );
        })}
      </div>
    </SectionForm>
  );
}

function CommerceSection({ initial }: { initial: SiteSettings["commerce"] }) {
  const s = useSection("commerce", initial);
  return (
    <SectionForm title="فروش و ارسال" description="قواعد عمومی سبد خرید." dirty={s.dirty} pending={s.pending} onSave={s.save}>
      <NumberField
        label="حد ارسال رایگان"
        money
        className="max-w-sm"
        value={String(s.value.freeShippingFrom)}
        onChange={(v) => s.setValue({ freeShippingFrom: Number(v) || 0 })}
        error={s.err("freeShippingFrom")}
        hint="برای سبدهای بالاتر از این مبلغ، روش‌های ارسالِ مشمول رایگان می‌شوند."
      />
    </SectionForm>
  );
}

function SeoSection({ initial }: { initial: SiteSettings["seo"] }) {
  const s = useSection("seo", initial);
  return (
    <SectionForm title="سئو و نمایه‌سازی" description="تنظیمات پیش‌فرض برای موتورهای جست‌وجو." dirty={s.dirty} pending={s.pending} onSave={s.save}>
      <SwitchField
        label="جلوگیری از نمایه‌سازی (noindex)"
        description="تا وقتی روشن است، موتورهای جست‌وجو صفحه‌های سایت را فهرست نمی‌کنند. پیش از روشن کردن نمایه‌سازی، مجوزها و الزامات قانونی را بررسی کنید."
        checked={s.value.noIndex}
        onChange={(noIndex) => s.setValue((cur) => ({ ...cur, noIndex }))}
      />
      <TextField label="پسوند عنوان صفحه‌ها" value={s.value.titleSuffix} onChange={(v) => s.setValue((cur) => ({ ...cur, titleSuffix: v }))} error={s.err("titleSuffix")} maxLength={100} hint="خالی بماند تا نام فروشگاه استفاده شود." />
      <TextAreaField label="توضیح متای پیش‌فرض" value={s.value.description} onChange={(v) => s.setValue((cur) => ({ ...cur, description: v }))} error={s.err("description")} maxLength={300} hint={`${s.value.description.length.toLocaleString("fa-IR")} نویسه · پیشنهاد: ۱۲۰ تا ۱۶۰`} />
    </SectionForm>
  );
}

export function SettingsView({ settings }: { settings: SiteSettings }) {
  return (
    <>
      <PageHeader title="تنظیمات" description="اطلاعات فروشگاه، راه‌های تماس و تنظیمات سراسری سایت." />
      <Tabs.Root defaultValue="general" orientation="vertical" dir="rtl" className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Tabs.List aria-label="بخش‌های تنظیمات" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:overflow-visible lg:rounded-2xl lg:border lg:bg-white lg:p-2">
          {SECTIONS.map((section) => (
            <Tabs.Trigger
              key={section.key}
              value={section.key}
              className="group flex h-10 shrink-0 items-center gap-3 rounded-xl px-3 text-start text-[0.8125rem] whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-mist hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 data-[state=active]:bg-carbon data-[state=active]:font-semibold data-[state=active]:text-white lg:h-auto lg:py-2.5"
            >
              <section.icon className="size-4 shrink-0 opacity-70 group-data-[state=active]:text-flare group-data-[state=active]:opacity-100" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block">{section.label}</span>
                <span className="hidden text-[0.68rem] font-normal opacity-70 lg:block lg:whitespace-normal">{section.description}</span>
              </span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <div className="min-w-0">
          {/* forceMount keeps unsaved edits when switching tabs */}
          <Tabs.Content value="general" forceMount className="data-[state=inactive]:hidden"><GeneralSection initial={settings.general} /></Tabs.Content>
          <Tabs.Content value="contact" forceMount className="data-[state=inactive]:hidden"><ContactSection initial={settings.contact} /></Tabs.Content>
          <Tabs.Content value="messengers" forceMount className="data-[state=inactive]:hidden"><MessengersSection initial={settings.messengers} /></Tabs.Content>
          <Tabs.Content value="commerce" forceMount className="data-[state=inactive]:hidden"><CommerceSection initial={settings.commerce} /></Tabs.Content>
          <Tabs.Content value="seo" forceMount className="data-[state=inactive]:hidden"><SeoSection initial={settings.seo} /></Tabs.Content>
          <p className="mt-3 flex items-center gap-1.5 px-1 text-[0.7rem] text-muted-foreground"><Globe className="size-3.5" aria-hidden="true" />تغییرات بلافاصله پس از ذخیره روی سایت اعمال می‌شوند.</p>
        </div>
      </Tabs.Root>
    </>
  );
}
