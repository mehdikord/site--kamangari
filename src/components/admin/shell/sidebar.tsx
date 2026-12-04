"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { cn } from "cn";
import { Mark } from "@/components/brand/logo";
import { fa } from "@/lib/format";
import { activeHref, NAV, type BadgeKey } from "./nav";

export type Badges = Partial<Record<BadgeKey, number>>;

export function SidebarNav({ badges, onNavigate }: { badges: Badges; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = activeHref(pathname);

  return (
    <nav aria-label="منوی مدیریت" className="flex-1 space-y-5 overflow-y-auto px-3 pb-6">
      {NAV.map((group) => (
        <div key={group.label || "root"}>
          {group.label && <p className="mb-1.5 px-3 text-[0.68rem] font-semibold tracking-wide text-white/35">{group.label}</p>}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const current = item.href === active;
              const count = item.badge ? badges[item.badge] : 0;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[0.8125rem] transition-colors",
                      current ? "bg-white/[0.09] font-semibold text-white" : "text-white/65 hover:bg-white/[0.05] hover:text-white",
                    )}
                  >
                    {current && <span className="absolute inset-y-2 -start-3 w-1 rounded-e-full bg-flare shadow-[0_0_14px_2px_rgb(255_122_69/0.55)]" aria-hidden="true" />}
                    <item.icon className={cn("size-[1.05rem] shrink-0", current ? "text-flare" : "text-white/45 group-hover:text-white/80")} aria-hidden="true" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {!!count && (
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[0.65rem] leading-none font-bold text-white">
                        {fa(count > 99 ? 99 : count)}
                        <span className="sr-only"> مورد جدید</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ badges, siteName }: { badges: Badges; siteName: string }) {
  return (
    <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col bg-carbon lg:flex">
      <SidebarBrand siteName={siteName} />
      <SidebarNav badges={badges} />
      <SidebarFooter />
    </aside>
  );
}

export function SidebarBrand({ siteName }: { siteName: string }) {
  return (
    <div className="flex h-16 shrink-0 items-center gap-3 px-5">
      <Mark className="size-9" />
      <div className="min-w-0 leading-tight">
        <p className="heading truncate text-sm text-white">{siteName}</p>
        <p className="text-[0.68rem] text-white/45">پنل مدیریت</p>
      </div>
    </div>
  );
}

export function SidebarFooter() {
  return (
    <div className="shrink-0 border-t border-white/[0.08] p-3">
      <a href="/" target="_blank" rel="noreferrer" className="flex h-10 items-center gap-3 rounded-xl px-3 text-[0.8125rem] text-white/65 transition-colors hover:bg-white/[0.05] hover:text-white">
        <ExternalLink className="size-4 text-white/45" aria-hidden="true" />
        مشاهده‌ی فروشگاه
      </a>
    </div>
  );
}
