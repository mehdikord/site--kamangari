import { Hash, ListChecks, SquareCheckBig, Type, type LucideIcon } from "lucide-react";
import { ATTRIBUTE_TYPE_META, type AttributeType } from "@/lib/attributes";

export const TYPE_ICONS: Record<AttributeType, LucideIcon> = { TEXT: Type, NUMBER: Hash, SELECT: ListChecks, CHECKBOX: SquareCheckBig };

/** "عدد · سانتی‌متر", "انتخابی · چندتایی"… */
export function TypeBadge({ type, unit, isMultiple }: { type: AttributeType; unit?: string; isMultiple?: boolean }) {
  const Icon = TYPE_ICONS[type];
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-lg bg-mist px-2 text-[0.7rem] font-semibold whitespace-nowrap">
      <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
      {ATTRIBUTE_TYPE_META[type].label}
      {type === "NUMBER" && unit && <span className="font-normal text-muted-foreground">· {unit}</span>}
      {type === "SELECT" && <span className="font-normal text-muted-foreground">· {isMultiple ? "چندتایی" : "تک‌انتخابی"}</span>}
    </span>
  );
}
