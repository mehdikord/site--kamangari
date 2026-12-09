"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, LayoutDashboard, MapPin, MessageSquareText, Package, ReceiptText, ShieldCheck, UserRoundPen, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "cn";
import { fa, faText } from "@/lib/format";
import { LogoutButton } from "./logout-button";
import { Avatar } from "./ui";

export interface PanelUser {
  name: string;
  mobile: string;
  since: string;
}

export interface NavCounts {
  current: number;
  unpaid: number;
  favorites: number;
  addresses: number;
}

const NAV: { href: string; label: string; short: string; icon: LucideIcon; badge?: (c: NavCounts) => number; alert?: (c: NavCounts) => boolean }[] = [
  { href: "/users", label: "پیشخوان", short: "پیشخوان", icon: LayoutDashboard },
  { href: "/users/orders", label: "سفارش‌ها", short: "سفارش‌ها", icon: Package, badge: (c) => c.current, alert: (c) => c.unpaid > 0 },
  { href: "/users/invoices", label: "فاکتورها", short: "فاکتورها", icon: ReceiptText },
  { href: "/users/addresses", label: "نشانی‌ها", short: "نشانی‌ها", icon: MapPin },
  { href: "/users/favorites", label: "علاقه‌مندی‌ها", short: "علاقه‌مندی", icon: Heart, badge: (c) => c.favorites },
  { href: "/users/reviews", label: "دیدگاه‌های من", short: "دیدگاه‌ها", icon: MessageSquareText },
  { href: "/users/profile", label: "اطلاعات حساب", short: "اطلاعات", icon: UserRoundPen },
  { href: "/users/security", label: "دستگاه‌ها و امنیت", short: "امنیت", icon: ShieldCheck },
];

const isActive = (pathname: string, href: string) => (href === "/users" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

function SideNav({ pathname, counts }: { pathname: string; counts: NavCounts }) {
  return (
    <nav aria-label="بخش‌های حساب کاربری" className="mt-3 space-y-0.5">
      {NAV.map(({ href, label, icon: Icon, badge, alert }) => {
        const active = isActive(pathname, href);
        const value = badge?.(counts) ?? 0;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("relative flex h-11 items-center gap-3 rounded-xl px-3 text-[0.8125rem] transition-colors", active ? "font-bold text-white" : "text-carbon hover:bg-mist")}>
            {active && <motion.span layoutId="users-nav" transition={{ type: "spring", bounce: 0.18, duration: 0.45 }} className="absolute inset-0 -z-0 rounded-xl bg-carbon" aria-hidden="true" />}
            <Icon className={cn("relative size-4.5", active ? "text-flare" : "text-muted-foreground")} aria-hidden="true" />
            <span className="relative flex-1">{label}</span>
            {alert?.(counts) && <span className="relative size-2 rounded-full bg-brand" aria-label="سفارش در انتظار پرداخت" />}
            {value > 0 && <span className={cn("relative grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[0.65rem] font-bold", active ? "bg-white/15" : "bg-mist")}>{fa(value)}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: a sticky strip of sections under the site header, scrolled so the current one is in view. */
function ChipNav({ pathname, counts }: { pathname: string; counts: NavCounts }) {
  const track = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = track.current?.querySelector<HTMLElement>("[aria-current=page]");
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
  }, [pathname]);

  return (
    <nav aria-label="بخش‌های حساب کاربری" className="sticky top-(--header-h) z-30 -mx-4 border-b bg-white/92 px-4 backdrop-blur-xl lg:hidden">
      <ul ref={track} className="no-scrollbar flex gap-1 overflow-x-auto overscroll-x-contain py-2">
        {NAV.map(({ href, short, icon: Icon, badge }) => {
          const active = isActive(pathname, href);
          const value = badge?.(counts) ?? 0;
          return (
            <li key={href} className="shrink-0">
              <Link href={href} aria-current={active ? "page" : undefined} className={cn("relative flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs whitespace-nowrap transition-colors", active ? "font-bold text-white" : "text-muted-foreground")}>
                {active && <motion.span layoutId="users-chip" transition={{ type: "spring", bounce: 0.18, duration: 0.4 }} className="absolute inset-0 rounded-full bg-carbon" aria-hidden="true" />}
                <Icon className={cn("relative size-4", active && "text-flare")} aria-hidden="true" />
                <span className="relative">{short}</span>
                {value > 0 && <span className="relative text-[0.65rem] opacity-70">{fa(value)}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PanelShell({ user, counts, children }: { user: PanelUser; counts: NavCounts; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="shell grid gap-6 pt-3 pb-8 lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:gap-8 lg:py-7">
      <aside className="hidden self-start lg:sticky lg:top-[calc(var(--header-h)+1.25rem)] lg:block">
        <div className="flex items-center gap-3 rounded-2xl border p-3.5">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold heading">{user.name}</p>
            <p dir="ltr" className="text-end text-xs text-muted-foreground tabular-nums">{faText(user.mobile)}</p>
          </div>
        </div>
        <SideNav pathname={pathname} counts={counts} />
        <div className="mt-3 border-t pt-3">
          <LogoutButton className="h-11 w-full rounded-xl px-3 text-[0.8125rem] hover:bg-[#fdecea]" />
        </div>
        <p className="mt-4 px-3 text-[0.7rem] text-muted-foreground">عضو از {user.since}</p>
      </aside>

      <div className="min-w-0">
        <div className="mb-1 flex items-center gap-3 lg:hidden">
          <Avatar name={user.name} className="size-10 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold heading">{user.name}</p>
            <p dir="ltr" className="text-end text-[0.7rem] text-muted-foreground tabular-nums">{faText(user.mobile)}</p>
          </div>
          <LogoutButton iconOnly className="grid size-10 place-items-center rounded-full bg-[#fdecea]" />
        </div>
        <ChipNav pathname={pathname} counts={counts} />
        <div className="pt-5 lg:pt-0">{children}</div>
      </div>
    </div>
  );
}
