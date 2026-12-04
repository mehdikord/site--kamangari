"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, CornerDownLeft, LogOut, Menu, Plus, Search, UserRound } from "lucide-react";
import { Dialog, DropdownMenu } from "radix-ui";
import { cn } from "cn";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { normalizeSearch } from "@/lib/format";
import { logout } from "@/app/admins/(auth)/login/actions";
import { activeHref, ALL_NAV_ITEMS } from "./nav";
import { SidebarBrand, SidebarFooter, SidebarNav, type Badges } from "./sidebar";

const QUICK_ACTIONS = [
  { href: "/admins/products/new", label: "افزودن محصول", icon: Plus, keywords: "کالا جدید" },
  { href: "/admins/blog/new", label: "نوشتن نوشته‌ی وبلاگ", icon: Plus, keywords: "مقاله جدید" },
  { href: "/admins/pages/new", label: "ساخت صفحه", icon: Plus, keywords: "صفحه جدید" },
  { href: "/admins/media", label: "بارگذاری فایل", icon: Plus, keywords: "آپلود رسانه تصویر" },
];

function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const results = useMemo(() => {
    const all = [...QUICK_ACTIONS, ...ALL_NAV_ITEMS];
    const words = normalizeSearch(query).split(" ").filter(Boolean);
    if (!words.length) return all;
    return all.filter((item) => {
      const hay = normalizeSearch(`${item.label} ${item.keywords ?? ""}`);
      return words.every((w) => hay.includes(w));
    });
  }, [query]);

  function go(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(value) => { onOpenChange(value); if (!value) setQuery(""); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-carbon/40 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl bg-white shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <Dialog.Title className="sr-only">جست‌وجو در پنل</Dialog.Title>
          <div className="flex items-center gap-3 border-b px-4">
            <Search className="size-4 text-muted-foreground" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
                if (e.key === "Enter" && results[index]) { e.preventDefault(); go(results[index].href); }
              }}
              placeholder="رفتن به بخش یا انجام کار…"
              aria-label="جست‌وجو در بخش‌های پنل"
              className="h-14 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded-md border bg-mist px-1.5 py-0.5 font-sans text-[0.65rem] text-muted-foreground">Esc</kbd>
          </div>
          <ul role="listbox" aria-label="نتایج" className="max-h-[50vh] overflow-y-auto p-2">
            {results.length === 0 && <li className="px-3 py-8 text-center text-xs text-muted-foreground">موردی پیدا نشد.</li>}
            {results.map((item, i) => (
              <li key={`${item.href}-${item.label}`} role="option" aria-selected={i === index}>
                <button
                  type="button"
                  onMouseMove={() => setIndex(i)}
                  onClick={() => go(item.href)}
                  className={cn("flex h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-[0.8125rem]", i === index ? "bg-mist" : "")}
                >
                  <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">{item.label}</span>
                  {i === index && <CornerDownLeft className="size-3.5 text-muted-foreground" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Topbar({ admin, badges, siteName }: { admin: { name: string; phone: string }; badges: Badges; siteName: string }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const section = ALL_NAV_ITEMS.find((item) => item.href === activeHref(pathname));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-mist/85 px-4 backdrop-blur-md sm:px-6">
      <button type="button" onClick={() => setMenu(true)} className="grid size-10 place-items-center rounded-xl hover:bg-white lg:hidden" aria-label="باز کردن منو">
        <Menu className="size-5" />
      </button>
      <p className="heading truncate text-sm text-muted-foreground max-lg:hidden">{section?.label ?? "پنل مدیریت"}</p>

      <button type="button" onClick={() => setPalette(true)} className="ms-auto flex h-10 w-full max-w-64 items-center gap-2.5 rounded-xl border bg-white px-3 text-xs text-muted-foreground transition-colors hover:border-input">
        <Search className="size-4" aria-hidden="true" />
        <span className="flex-1 text-start">جست‌وجو در پنل…</span>
        <kbd dir="ltr" className="rounded-md border bg-mist px-1.5 py-0.5 font-sans text-[0.65rem] max-sm:hidden">Ctrl K</kbd>
      </button>

      <DropdownMenu.Root dir="rtl">
        <DropdownMenu.Trigger className="flex h-10 shrink-0 items-center gap-2 rounded-xl px-1.5 transition-colors hover:bg-white data-[state=open]:bg-white sm:pe-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-carbon text-xs font-bold text-white">{admin.name.trim().charAt(0) || "م"}</span>
          <span className="text-[0.8125rem] font-semibold max-sm:hidden">{admin.name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground max-sm:hidden" aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={8} className="z-50 w-56 rounded-2xl border bg-white p-1.5 shadow-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
            <div className="px-3 py-2">
              <p className="text-[0.8125rem] font-semibold">{admin.name}</p>
              <p dir="ltr" className="text-end text-xs text-muted-foreground">{admin.phone}</p>
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item asChild>
              <Link href="/admins/profile" className="flex h-10 items-center gap-2.5 rounded-xl px-3 text-[0.8125rem] outline-none data-[highlighted]:bg-mist">
                <UserRound className="size-4 text-muted-foreground" />
                حساب کاربری و امنیت
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild onSelect={(e) => e.preventDefault()}>
              <form action={logout}>
                <button type="submit" className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-[0.8125rem] text-danger outline-none hover:bg-danger/5">
                  <LogOut className="size-4" />
                  خروج
                </button>
              </form>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="right" className="flex w-72 flex-col gap-0 border-0 bg-carbon p-0 text-white [&>button]:text-white">
          <SheetTitle className="sr-only">منوی مدیریت</SheetTitle>
          <SidebarBrand siteName={siteName} />
          <SidebarNav badges={badges} onNavigate={() => setMenu(false)} />
          <SidebarFooter />
        </SheetContent>
      </Sheet>

      <CommandPalette open={palette} onOpenChange={setPalette} />
    </header>
  );
}
