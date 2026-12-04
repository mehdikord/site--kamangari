import {
  BadgePercent,
  FileText,
  FolderTree,
  Gauge,
  Images,
  Inbox,
  LayoutList,
  MessageCircleQuestion,
  MessagesSquare,
  Newspaper,
  Package,
  Quote,
  ReceiptText,
  Settings,
  SlidersHorizontal,
  ShieldUser,
  Smartphone,
  Star,
  Tag,
  Truck,
  type LucideIcon,
} from "lucide-react";

export type BadgeKey = "orders" | "reviews" | "inquiries";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: BadgeKey;
  /** Extra words for the command palette */
  keywords?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: "",
    items: [{ href: "/admins", label: "داشبورد", icon: Gauge, keywords: "خانه آمار" }],
  },
  {
    label: "فروش",
    items: [
      { href: "/admins/orders", label: "سفارش‌ها", icon: ReceiptText, badge: "orders", keywords: "فاکتور خرید" },
      { href: "/admins/coupons", label: "کدهای تخفیف", icon: BadgePercent, keywords: "کوپن" },
      { href: "/admins/shipping", label: "روش‌های ارسال", icon: Truck, keywords: "پست پیک" },
    ],
  },
  {
    label: "کاتالوگ",
    items: [
      { href: "/admins/products", label: "محصولات", icon: Package, keywords: "کالا موجودی قیمت" },
      { href: "/admins/categories", label: "دسته‌بندی‌ها", icon: FolderTree, keywords: "گروه نوع" },
      { href: "/admins/attributes", label: "ویژگی‌های محصول", icon: SlidersHorizontal, keywords: "مشخصات فنی فیلتر جنس طعم" },
      { href: "/admins/brands", label: "برندها", icon: Tag },
      { href: "/admins/reviews", label: "نظرات محصولات", icon: Star, badge: "reviews", keywords: "دیدگاه امتیاز" },
    ],
  },
  {
    label: "محتوا",
    items: [
      { href: "/admins/blog", label: "نوشته‌های وبلاگ", icon: Newspaper, keywords: "مقاله پست" },
      { href: "/admins/blog/categories", label: "دسته‌های وبلاگ", icon: LayoutList },
      { href: "/admins/pages", label: "صفحات", icon: FileText, keywords: "قوانین" },
      { href: "/admins/faq", label: "سوالات متداول", icon: MessageCircleQuestion, keywords: "پرسش" },
      { href: "/admins/testimonials", label: "نظر مشتریان", icon: Quote, keywords: "رضایت" },
      { href: "/admins/media", label: "رسانه", icon: Images, keywords: "فایل تصویر ویدیو آپلود" },
    ],
  },
  {
    label: "ارتباطات",
    items: [
      { href: "/admins/inquiries", label: "پیام‌ها و درخواست‌ها", icon: Inbox, badge: "inquiries", keywords: "تماس عمده" },
      { href: "/admins/newsletter", label: "خبرنامه", icon: Smartphone, keywords: "مشترک" },
    ],
  },
  {
    label: "سیستم",
    items: [
      { href: "/admins/settings", label: "تنظیمات", icon: Settings, keywords: "تماس سئو" },
      { href: "/admins/admins", label: "مدیران", icon: ShieldUser, keywords: "کاربر دسترسی" },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV.flatMap((group) => group.items);

/** The nav item that owns a path: the longest matching prefix wins. */
export function activeHref(pathname: string) {
  let best = "";
  for (const item of ALL_NAV_ITEMS) {
    const match = item.href === "/admins" ? pathname === "/admins" : pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (match && item.href.length > best.length) best = item.href;
  }
  return best;
}

export const MessagesIcon = MessagesSquare;
