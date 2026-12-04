import {
  Box,
  Briefcase,
  Cigarette,
  Coffee,
  Droplets,
  Flame,
  FlaskConical,
  Gem,
  Gift,
  LayoutGrid,
  Leaf,
  Package,
  Puzzle,
  Sparkles,
  Sprout,
  Wind,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/** Icons an admin can give a category. The key is what the database stores. */
export const CATEGORY_ICONS = {
  hookah: { icon: FlaskConical, label: "قلیان" },
  leaf: { icon: Leaf, label: "برگ" },
  puzzle: { icon: Puzzle, label: "قطعه" },
  cigarette: { icon: Cigarette, label: "سیگار" },
  flame: { icon: Flame, label: "شعله" },
  briefcase: { icon: Briefcase, label: "کیف" },
  sprout: { icon: Sprout, label: "جوانه" },
  wind: { icon: Wind, label: "دود" },
  droplets: { icon: Droplets, label: "مایع" },
  coffee: { icon: Coffee, label: "فنجان" },
  gift: { icon: Gift, label: "هدیه" },
  gem: { icon: Gem, label: "لوکس" },
  sparkles: { icon: Sparkles, label: "ویژه" },
  wrench: { icon: Wrench, label: "ابزار" },
  package: { icon: Package, label: "بسته" },
  box: { icon: Box, label: "جعبه" },
  grid: { icon: LayoutGrid, label: "عمومی" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;

export type CategoryIconKey = keyof typeof CATEGORY_ICONS;

export function CategoryIcon({ icon, className }: { icon: string | null | undefined; className?: string }) {
  const Icon = (icon && Object.hasOwn(CATEGORY_ICONS, icon) ? CATEGORY_ICONS[icon as CategoryIconKey].icon : LayoutGrid) as LucideIcon;
  return <Icon className={className} aria-hidden="true" />;
}
