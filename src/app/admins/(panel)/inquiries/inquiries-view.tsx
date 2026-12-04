"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, Inbox, Mail, MailOpen, Phone, Trash2, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/admin/confirm";
import { FilterSelect, FilterTabs, Pagination, SearchBox, Table, Td, Th, Toolbar, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate, faText } from "@/lib/format";
import { archiveInquiries, deleteInquiries, markInquiries } from "./actions";

export interface InquiryRow {
  id: number;
  type: "CONTACT" | "WHOLESALE";
  name: string;
  mobile: string;
  subject: string;
  message: string;
  read: boolean;
  archived: boolean;
  ip: string;
  createdAt: number;
}

const TYPE_LABEL = { CONTACT: "تماس", WHOLESALE: "درخواست عمده" } as const;

function InquiryDialog({ item, onClose, onDelete }: { item: InquiryRow | null; onClose: () => void; onDelete: (item: InquiryRow) => void }) {
  const { run, pending } = useAction();
  return (
    <Dialog.Root open={!!item} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-carbon/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92svh] flex-col rounded-t-3xl bg-white shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl">
          {item && (
            <>
              <header className="flex items-start gap-3 border-b px-5 pt-5 pb-4 sm:px-6">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge tone={item.type === "WHOLESALE" ? "brand" : "info"}>{TYPE_LABEL[item.type]}</Badge>
                    {item.archived && <Badge>بایگانی</Badge>}
                  </div>
                  <Dialog.Title className="heading text-base">{item.subject || `پیام ${item.name}`}</Dialog.Title>
                  <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">{faDate(item.createdAt)}</Dialog.Description>
                </div>
                <Dialog.Close className="-me-1.5 -mt-1 grid size-9 place-items-center rounded-xl text-muted-foreground hover:bg-mist hover:text-foreground" aria-label="بستن">
                  <X className="size-4.5" />
                </Dialog.Close>
              </header>
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-mist px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.8125rem] font-semibold">{item.name}</p>
                    <p dir="ltr" className="text-end text-xs text-muted-foreground">{faText(item.mobile)}</p>
                  </div>
                  <Button asChild size="sm" variant="outline"><a href={`tel:${item.mobile}`}><Phone />تماس</a></Button>
                </div>
                <p className="text-[0.875rem] leading-8 break-words whitespace-pre-line">{item.message}</p>
                {item.ip && <p className="text-[0.7rem] text-muted-foreground">IP فرستنده: <span dir="ltr" className="font-mono">{item.ip}</span></p>}
              </div>
              <footer className="flex flex-wrap items-center gap-2 border-t bg-mist/40 px-5 py-3.5 sm:px-6">
                <Button type="button" variant="ghost" size="sm" className="text-danger hover:text-danger" onClick={() => onDelete(item)}><Trash2 />حذف</Button>
                <div className="ms-auto flex gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => run(() => markInquiries({ ids: [item.id], read: false }), { success: "به‌عنوان خوانده‌نشده علامت خورد.", onSuccess: onClose })}><Mail />خوانده‌نشده</Button>
                  <Button type="button" variant="brand" size="sm" disabled={pending} onClick={() => run(() => archiveInquiries({ ids: [item.id], archived: !item.archived }), { success: item.archived ? "به صندوق ورودی برگشت." : "بایگانی شد.", onSuccess: onClose })}>
                    {item.archived ? <><ArchiveRestore />بازگردانی</> : <><Archive />بایگانی</>}
                  </Button>
                </div>
              </footer>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function InquiriesView({ rows, page, pages, total, counts }: { rows: InquiryRow[]; page: number; pages: number; total: number; counts: Partial<Record<InquiryRow["type"], number>> }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [selected, setSelected] = useState<number[]>([]);
  const [viewing, setViewing] = useState<InquiryRow | null>(null);
  const all = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  function open(item: InquiryRow) {
    setViewing(item);
    if (!item.read) void run(() => markInquiries({ ids: [item.id], read: true }), { success: false });
  }

  async function remove(ids: number[]) {
    const ok = await confirm({ title: ids.length > 1 ? `حذف ${fa(ids.length)} پیام` : "حذف پیام", description: "پیام برای همیشه حذف می‌شود. برای نگه‌داشتن سابقه، بایگانی را انتخاب کنید.", confirmLabel: "حذف" });
    if (!ok) return;
    const done = await run(() => deleteInquiries({ ids }), { success: "حذف شد." });
    if (done !== undefined) {
      setSelected([]);
      setViewing(null);
    }
  }

  const bulk = (call: () => ReturnType<typeof markInquiries>, success: string) => run(call, { success, onSuccess: () => setSelected([]) });

  return (
    <>
      <PageHeader title="پیام‌ها و درخواست‌ها" description="پیام‌های فرم تماس و درخواست‌های خرید عمده." />

      <div className="mb-3">
        <FilterTabs
          param="type"
          options={[
            { value: "", label: "همه", count: (counts.CONTACT ?? 0) + (counts.WHOLESALE ?? 0) },
            { value: "CONTACT", label: "تماس", count: counts.CONTACT ?? 0 },
            { value: "WHOLESALE", label: "خرید عمده", count: counts.WHOLESALE ?? 0 },
          ]}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Toolbar>
          <SearchBox placeholder="نام، موبایل یا متن پیام…" />
          <FilterSelect param="box" label="صندوق ورودی" options={[{ value: "unread", label: "فقط خوانده‌نشده" }, { value: "archived", label: "بایگانی" }]} className="ms-auto" />
        </Toolbar>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent/40 px-5 py-2.5 text-xs">
            <span className="font-semibold">{fa(selected.length)} پیام انتخاب شده</span>
            <div className="ms-auto flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk(() => markInquiries({ ids: selected, read: true }), "خوانده شد.")}>خوانده‌شده</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk(() => markInquiries({ ids: selected, read: false }), "خوانده‌نشده شد.")}>خوانده‌نشده</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => bulk(() => archiveInquiries({ ids: selected, archived: !rows[0]?.archived }), "انجام شد.")}>{rows[0]?.archived ? "بازگردانی" : "بایگانی"}</Button>
              <Button size="sm" variant="destructive" disabled={pending} onClick={() => remove(selected)}>حذف</Button>
            </div>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState icon={Inbox} title="پیامی نیست" text="پیام‌های فرم تماس و درخواست‌های عمده‌ی سایت اینجا جمع می‌شوند." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th className="w-10"><Checkbox checked={all} onCheckedChange={(v) => setSelected(v ? rows.map((r) => r.id) : [])} aria-label="انتخاب همه" /></Th>
                <Th>فرستنده</Th>
                <Th>پیام</Th>
                <Th>نوع</Th>
                <Th>تاریخ</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Tr key={row.id} className={cn("cursor-pointer", selected.includes(row.id) && "bg-accent/30")} onClick={(e) => { if (!(e.target as HTMLElement).closest("button,[role=checkbox]")) open(row); }}>
                  <Td><Checkbox checked={selected.includes(row.id)} onCheckedChange={(v) => setSelected((s) => (v ? [...s, row.id] : s.filter((x) => x !== row.id)))} aria-label={`انتخاب پیام ${row.name}`} /></Td>
                  <Td className="w-56">
                    <div className="flex items-center gap-2">
                      {row.read ? <MailOpen className="size-4 shrink-0 text-muted-foreground/60" aria-label="خوانده‌شده" /> : <span className="size-2 shrink-0 rounded-full bg-brand" aria-label="خوانده‌نشده" />}
                      <div className="min-w-0">
                        <button type="button" onClick={() => open(row)} className={cn("block truncate text-start hover:text-brand", !row.read && "font-bold")}>{row.name}</button>
                        <p dir="ltr" className="text-end text-[0.7rem] text-muted-foreground">{faText(row.mobile)}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    {row.subject && <p className={cn("line-clamp-1", !row.read && "font-semibold")}>{row.subject}</p>}
                    <p className="line-clamp-1 max-w-xl text-xs text-muted-foreground">{row.message}</p>
                  </Td>
                  <Td><Badge tone={row.type === "WHOLESALE" ? "brand" : "info"}>{TYPE_LABEL[row.type]}</Badge></Td>
                  <Td className="text-xs whitespace-nowrap text-muted-foreground">{faDate(row.createdAt)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        <div className="border-t"><Pagination page={page} pages={pages} total={total} /></div>
      </div>

      <InquiryDialog item={viewing} onClose={() => setViewing(null)} onDelete={(item) => remove([item.id])} />
    </>
  );
}
