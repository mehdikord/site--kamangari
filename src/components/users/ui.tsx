import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { STATUS_TONE } from "@/lib/account";
import type { OrderStatusKey } from "@/lib/admin/order-status";
import { BUYER_STATUS } from "@/lib/order-view";

/** Title row of a panel page; the action sits at the end on wide screens and below on phones. */
export function PanelHead({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 lg:mb-6">
      <div className="min-w-0">
        <h1 className="heading text-lg lg:text-[1.375rem]">{title}</h1>
        {text && <p className="mt-0.5 max-w-xl text-xs leading-6 text-muted-foreground lg:text-[0.8125rem]">{text}</p>}
      </div>
      {children}
    </div>
  );
}

export function StatusChip({ status, className }: { status: OrderStatusKey; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[0.7rem] font-bold whitespace-nowrap", STATUS_TONE[status], className)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {BUYER_STATUS[status]}
    </span>
  );
}

/** Initials on a steel disc; the first letter of each name. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("‌");
  return (
    <span aria-hidden="true" className={cn("grid size-12 shrink-0 place-items-center rounded-full bg-carbon text-base font-extrabold text-white heading", className)}>
      {initials || "ک"}
    </span>
  );
}

/** An empty list says what goes here and how to start filling it. */
export function EmptyPanel({ icon: Icon, title, text, href, action, onAction }: { icon: LucideIcon; title: string; text: string; href?: string; action?: string; onAction?: () => void }) {
  return (
    <div className="grid place-items-center rounded-3xl border border-dashed px-6 py-14 text-center">
      <div className="max-w-xs">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-mist text-muted-foreground">
          <Icon className="size-7" strokeWidth={1.5} aria-hidden="true" />
        </span>
        <h2 className="heading mt-4 text-base">{title}</h2>
        <p className="mt-1 text-xs leading-6 text-muted-foreground">{text}</p>
        {action && href && (
          <Button asChild variant="brand" className="mt-5 rounded-xl">
            <Link href={href}>{action}</Link>
          </Button>
        )}
        {action && !href && onAction && (
          <Button variant="brand" className="mt-5 rounded-xl" onClick={onAction}>{action}</Button>
        )}
      </div>
    </div>
  );
}
