"use client";

import Link from "next/link";
import { Pencil, Trash2, type LucideIcon } from "lucide-react";
import { Tooltip } from "radix-ui";
import { cn } from "cn";

export function IconAction({ label, icon: Icon, onClick, href, tone, disabled }: { label: string; icon: LucideIcon; onClick?: () => void; href?: string; tone?: "danger"; disabled?: boolean }) {
  const className = cn(
    "grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-mist hover:text-foreground disabled:pointer-events-none disabled:opacity-40",
    tone === "danger" && "hover:bg-danger/10 hover:text-danger",
  );
  const content = <Icon className="size-4" aria-hidden="true" />;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        {href ? (
          <Link href={href} aria-label={label} className={className}>{content}</Link>
        ) : (
          <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className={className}>{content}</button>
        )}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={4} className="z-[70] rounded-md bg-carbon px-2 py-1 text-[0.7rem] text-white">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** The standard edit + delete pair at the end of a table row. */
export function RowActions({ onEdit, editHref, onDelete, children }: { onEdit?: () => void; editHref?: string; onDelete?: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      {children}
      {(onEdit || editHref) && <IconAction label="ویرایش" icon={Pencil} onClick={onEdit} href={editHref} />}
      {onDelete && <IconAction label="حذف" icon={Trash2} onClick={onDelete} tone="danger" />}
    </div>
  );
}
