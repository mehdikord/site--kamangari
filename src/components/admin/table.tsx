"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, LoaderCircle, Search, X } from "lucide-react";
import { cn } from "cn";
import { fa } from "@/lib/format";

/* ─── table primitives ─────────────────────────────────── */

export function Table({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("relative overflow-x-auto", className)}>
      <table className="w-full min-w-[40rem] border-collapse text-[0.8125rem]">{children}</table>
    </div>
  );
}

export function Th({ className, children, ...props }: React.ComponentProps<"th">) {
  return (
    <th scope="col" className={cn("h-10 border-b bg-mist/60 px-4 text-start text-[0.7rem] font-semibold whitespace-nowrap text-muted-foreground first:ps-5 last:pe-5", className)} {...props}>
      {children}
    </th>
  );
}

export function Td({ className, children, ...props }: React.ComponentProps<"td">) {
  return (
    <td className={cn("border-b px-4 py-3 align-middle first:ps-5 last:pe-5 [tr:last-child>&]:border-b-0", className)} {...props}>
      {children}
    </td>
  );
}

export function Tr({ className, children, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr className={cn("transition-colors hover:bg-mist/50", className)} {...props}>
      {children}
    </tr>
  );
}

/* ─── URL state ────────────────────────────────────────── */

/** Updates query parameters (and resets paging) without a full reload. */
export function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  function update(changes: Record<string, string | null | undefined>, { keepPage = false } = {}) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === "") next.delete(key);
      else next.set(key, value);
    }
    if (!keepPage) next.delete("page");
    const search = next.toString();
    start(() => router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false }));
  }

  return { update, pending, params };
}

export function SearchBox({ placeholder = "جست‌وجو…", param = "q", className }: { placeholder?: string; param?: string; className?: string }) {
  const { update, pending, params } = useQueryUpdater();
  const [value, setValue] = useState(params.get(param) ?? "");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function change(next: string) {
    setValue(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => update({ [param]: next.trim() }), 350);
  }

  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      {pending ? (
        <LoaderCircle className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden="true" />
      ) : (
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      )}
      <input
        type="search"
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-xl border border-input bg-white ps-9 pe-9 text-[0.8125rem] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => change("")} aria-label="پاک کردن جست‌وجو" className="absolute end-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-mist">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function FilterSelect({ param, label, options, className }: { param: string; label: string; options: { value: string; label: string }[]; className?: string }) {
  const { update, params } = useQueryUpdater();
  return (
    <select
      aria-label={label}
      value={params.get(param) ?? ""}
      onChange={(e) => update({ [param]: e.target.value })}
      className={cn("h-10 rounded-xl border border-input bg-white ps-3 pe-8 text-[0.8125rem] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30", className)}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

/** Pill tabs that set one query parameter, e.g. order status. */
export function FilterTabs({ param, options }: { param: string; options: { value: string; label: string; count?: number }[] }) {
  const { update, params } = useQueryUpdater();
  const current = params.get(param) ?? "";
  return (
    <div role="tablist" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
      {options.map((o) => {
        const active = current === o.value;
        return (
          <button
            key={o.value || "all"}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => update({ [param]: o.value })}
            className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors", active ? "bg-carbon text-white" : "text-muted-foreground hover:bg-white hover:text-foreground")}
          >
            {o.label}
            {o.count !== undefined && <span className={cn("rounded-full px-1.5 text-[0.65rem]", active ? "bg-white/15" : "bg-secondary")}>{fa(o.count)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center gap-2 border-b px-4 py-3 sm:px-5", className)}>{children}</div>;
}

export function Pagination({ page, pages, total }: { page: number; pages: number; total: number }) {
  const pathname = usePathname();
  const params = useSearchParams();
  if (pages <= 1) return total ? <p className="px-5 py-3 text-xs text-muted-foreground">{fa(total)} مورد</p> : null;

  const href = (p: number) => {
    const next = new URLSearchParams(params.toString());
    if (p <= 1) next.delete("page");
    else next.set("page", String(p));
    const search = next.toString();
    return search ? `${pathname}?${search}` : pathname;
  };

  const around = [...new Set([1, page - 1, page, page + 1, pages])].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  const item = "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs transition-colors";

  return (
    <nav aria-label="صفحه‌بندی" className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
      <p className="text-xs text-muted-foreground">{fa(total)} مورد · صفحه‌ی {fa(page)} از {fa(pages)}</p>
      <ul className="flex items-center gap-1">
        <li>
          {page > 1 ? (
            <Link href={href(page - 1)} className={cn(item, "hover:bg-mist")} aria-label="صفحه‌ی قبل"><ChevronRight className="size-4" /></Link>
          ) : (
            <span className={cn(item, "opacity-40")}><ChevronRight className="size-4" /></span>
          )}
        </li>
        {around.map((p, i) => (
          <li key={p} className="flex items-center gap-1">
            {i > 0 && p - around[i - 1] > 1 && <span className="px-1 text-xs text-muted-foreground">…</span>}
            <Link href={href(p)} aria-current={p === page ? "page" : undefined} className={cn(item, p === page ? "bg-carbon font-semibold text-white" : "hover:bg-mist")}>
              {fa(p)}
            </Link>
          </li>
        ))}
        <li>
          {page < pages ? (
            <Link href={href(page + 1)} className={cn(item, "hover:bg-mist")} aria-label="صفحه‌ی بعد"><ChevronLeft className="size-4" /></Link>
          ) : (
            <span className={cn(item, "opacity-40")}><ChevronLeft className="size-4" /></span>
          )}
        </li>
      </ul>
    </nav>
  );
}
