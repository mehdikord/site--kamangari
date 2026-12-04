"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Smartphone } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { RowActions } from "@/components/admin/row-actions";
import { FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate, faText } from "@/lib/format";
import { deleteSubscribers, setSubscribersActive } from "./actions";

export interface SubscriberRow {
  id: number;
  mobile: string;
  isActive: boolean;
  createdAt: number;
}

export function NewsletterView({ rows, page, pages, total, active, all }: { rows: SubscriberRow[]; page: number; pages: number; total: number; active: number; all: number }) {
  const confirm = useConfirm();
  const params = useSearchParams();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState<number[]>([]);
  const allSelected = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  const state = params.get("state");
  const exportHref = `/api/admins/newsletter/export${state ? `?${new URLSearchParams({ state })}` : ""}`;

  async function remove(ids: number[]) {
    const ok = await confirm({ title: ids.length > 1 ? `حذف ${fa(ids.length)} مشترک` : "حذف مشترک", description: "شماره از فهرست خبرنامه حذف می‌شود. اگر فقط نمی‌خواهید پیامی بگیرد، غیرفعالش کنید.", confirmLabel: "حذف" });
    if (ok && (await run(() => deleteSubscribers({ ids }), { success: "حذف شد." })) !== undefined) setSelected([]);
  }

  return (
    <>
      <PageHeader
        title="خبرنامه"
        description="شماره‌هایی که برای دریافت تخفیف‌ها و اخبار عضو شده‌اند."
        actions={<Button asChild variant="outline"><a href={exportHref} download><Download />خروجی CSV</a></Button>}
      />

      <div className="mb-3">
        <FilterTabs param="state" options={[{ value: "", label: "همه", count: all }, { value: "active", label: "فعال", count: active }, { value: "inactive", label: "غیرفعال", count: all - active }]} />
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar><SearchBox placeholder="جست‌وجوی شماره…" /></Toolbar>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent/40 px-5 py-2.5 text-xs">
            <span className="font-semibold">{fa(selected.length)} شماره انتخاب شده</span>
            <div className="ms-auto flex gap-1.5">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setSubscribersActive({ ids: selected, isActive: true }), { success: "فعال شد.", onSuccess: () => setSelected([]) })}>فعال</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setSubscribersActive({ ids: selected, isActive: false }), { success: "غیرفعال شد.", onSuccess: () => setSelected([]) })}>غیرفعال</Button>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(selected)}>حذف</Button>
            </div>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState icon={Smartphone} title="مشترکی پیدا نشد" text="شماره‌هایی که در فرم خبرنامه‌ی سایت ثبت می‌شوند اینجا نمایش داده می‌شوند." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="w-10"><Checkbox checked={allSelected} onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])} aria-label="انتخاب همه" /></Th>
                <Th>شماره‌ی موبایل</Th>
                <Th>تاریخ عضویت</Th>
                <Th>فعال</Th>
                <Th className="w-16"><span className="sr-only">عملیات</span></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id} className={cn(selected.includes(row.id) && "bg-accent/30")}>
                  <Td><Checkbox checked={selected.includes(row.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, row.id] : s.filter((x) => x !== row.id)))} aria-label={`انتخاب ${row.mobile}`} /></Td>
                  <Td><span dir="ltr" className={cn("font-semibold tabular-nums", !row.isActive && "text-muted-foreground line-through")}>{faText(row.mobile)}</span></Td>
                  <Td className="text-xs text-muted-foreground">{faDate(row.createdAt)}</Td>
                  <Td><Switch checked={row.isActive} aria-label={`فعال بودن ${row.mobile}`} onCheckedChange={(isActive) => run(() => setSubscribersActive({ ids: [row.id], isActive }), { success: isActive ? "فعال شد." : "غیرفعال شد." })} /></Td>
                  <Td><RowActions onDelete={() => remove([row.id])} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>
    </>
  );
}
