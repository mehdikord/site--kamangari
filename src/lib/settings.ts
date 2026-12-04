// Site settings: shapes, defaults and validation. Shared by the panel, the server and the storefront.
import { z } from "zod";
import { digitsOnly, faText } from "./format";

export const MESSENGERS = [
  { id: "telegram", label: "تلگرام" },
  { id: "whatsapp", label: "واتساپ" },
  { id: "instagram", label: "اینستاگرام" },
  { id: "bale", label: "بله" },
  { id: "eitaa", label: "ایتا" },
  { id: "rubika", label: "روبیکا" },
] as const;

export type MessengerId = (typeof MESSENGERS)[number]["id"];

const text = (label: string, max: number) => z.string().trim().min(1, `${label} را وارد کنید.`).max(max, `${label} حداکثر ${max.toLocaleString("fa-IR")} نویسه است.`);
const optionalText = (max: number) => z.string().trim().max(max, `حداکثر ${max.toLocaleString("fa-IR")} نویسه.`);

export const settingsSchemas = {
  general: z.object({
    name: text("نام فروشگاه", 100),
    shortName: text("نام کوتاه", 50),
    slogan: optionalText(150),
    intro: optionalText(500),
    healthWarning: optionalText(500),
    quitLine: optionalText(300),
  }),
  contact: z.object({
    phone: optionalText(30),
    mobile: optionalText(30),
    email: z.union([z.literal(""), z.email("ایمیل معتبر نیست.")]),
    address: optionalText(300),
    hours: optionalText(150),
  }),
  messengers: z
    .array(
      z.object({
        id: z.enum(MESSENGERS.map((m) => m.id) as [MessengerId, ...MessengerId[]]),
        href: z.union([z.literal(""), z.url("نشانی باید با https:// شروع شود.").refine((v) => v.startsWith("https://"), "نشانی باید با https:// شروع شود.")]),
        handle: optionalText(100),
      }),
    )
    .max(MESSENGERS.length),
  commerce: z.object({
    freeShippingFrom: z.coerce.number().int("عدد صحیح وارد کنید.").min(0, "مبلغ نمی‌تواند منفی باشد.").max(10_000_000_000),
  }),
  seo: z.object({
    noIndex: z.boolean(),
    titleSuffix: optionalText(100),
    description: optionalText(300),
  }),
};

export type SettingsKey = keyof typeof settingsSchemas;
export type SiteSettings = { [K in SettingsKey]: z.infer<(typeof settingsSchemas)[K]> };

export const DEFAULT_SETTINGS: SiteSettings = {
  general: {
    name: "دخانیات کمانگری",
    shortName: "کمانگری",
    slogan: "اصالت در کالا، اطمینان در خرید",
    intro: "عرضه‌ی عمده و جزئی قلیان، لوازم و محصولات دخانی، با ضمانت اصالت و ارسال به سراسر کشور.",
    healthWarning: "دخانیات عامل سرطان، سکته و بیماری‌های قلبی و ریوی است. فروش به افراد زیر ۱۸ سال ممنوع است.",
    quitLine: "مشاوره‌ی رایگان ترک دخانیات و پرسش سلامت: ۴۰۳۰",
  },
  contact: {
    phone: "021-00000000",
    mobile: "0912-000-0000",
    email: "info@example.com",
    address: "تهران، نشانی فروشگاه پس از تأیید مشتری درج می‌شود",
    hours: "حضوری شنبه تا پنجشنبه، ۹ تا ۲۱",
  },
  messengers: [
    { id: "telegram", href: "https://t.me/", handle: "شناسه‌ی تلگرام" },
    { id: "whatsapp", href: "https://wa.me/", handle: "شماره‌ی واتساپ" },
    { id: "instagram", href: "https://instagram.com/", handle: "صفحه‌ی اینستاگرام" },
    { id: "bale", href: "https://ble.ir/", handle: "شناسه‌ی بله" },
    { id: "eitaa", href: "https://eitaa.com/", handle: "شناسه‌ی ایتا" },
    { id: "rubika", href: "https://rubika.ir/", handle: "شناسه‌ی روبیکا" },
  ],
  commerce: { freeShippingFrom: 10_000_000 },
  // stays on until the legal and licensing questions in README are settled
  seo: { noIndex: true, titleSuffix: "", description: "" },
};

/** "021-0000 0000" → "tel:+982100000000" */
export function telHref(phone: string) {
  let digits = digitsOnly(phone);
  if (!digits) return "";
  if (digits.startsWith("0")) digits = `98${digits.slice(1)}`;
  return `tel:+${digits}`;
}

/** Ready-to-render values derived from the stored settings. */
export function presentSettings(settings: SiteSettings) {
  const { general, contact } = settings;
  return {
    ...settings,
    site: {
      ...general,
      phone: { label: faText(contact.phone), href: telHref(contact.phone) },
      mobile: { label: faText(contact.mobile), href: telHref(contact.mobile) },
      email: contact.email,
      address: contact.address,
      hours: contact.hours,
      messengers: settings.messengers
        .filter((m) => m.href)
        .map((m) => ({ ...m, label: MESSENGERS.find((x) => x.id === m.id)?.label ?? m.id })),
    },
  };
}

export type PresentedSettings = ReturnType<typeof presentSettings>;
