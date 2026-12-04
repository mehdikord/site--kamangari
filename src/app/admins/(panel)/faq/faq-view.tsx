"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, House, MessageCircleQuestion, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { SelectField, SwitchField, TextAreaField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { IconAction } from "@/components/admin/row-actions";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa } from "@/lib/format";
import { toSlug } from "@/lib/validation";
import { deleteFaq, deleteFaqGroup, reorderFaqGroups, reorderFaqs, saveFaq, saveFaqGroup, toggleFaq } from "./actions";

export interface FaqGroupRow {
  id: number;
  title: string;
  slug: string;
  isActive: boolean;
  count: number;
}

export interface FaqRow {
  id: number;
  groupId: number;
  question: string;
  answer: string;
  showOnHome: boolean;
  isActive: boolean;
}

function swap<T>(list: T[], from: number, to: number) {
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

const arrow = "grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-mist hover:text-foreground disabled:pointer-events-none disabled:opacity-25";

// ── Dialogs ───────────────────────────────────────────────

function GroupDialog({ group, open, onClose }: { group: FaqGroupRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues(group ?? { title: "", slug: "", isActive: true });
  const [slugTouched, setSlugTouched] = useState(!!group);

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={group ? `ویرایش گروه «${group.title}»` : "گروه جدید"}
      size="sm"
      pending={pending}
      onSubmit={() => run(() => saveFaqGroup({ id: group?.id, title: values.title, slug: values.slug, isActive: values.isActive }), { success: group ? "گروه ذخیره شد." : "گروه اضافه شد.", onSuccess: onClose })}
    >
      <TextField label="عنوان گروه" required value={values.title} error={errors.title} maxLength={150} placeholder="مثلاً ارسال و تحویل" onChange={(v) => { set("title", v); if (!slugTouched) set("slug", toSlug(v)); }} />
      <TextField label="نامک (slug)" required dir="ltr" value={values.slug} error={errors.slug} maxLength={120} hint="شناسه‌ی بخش در صفحه‌ی سوالات متداول (#نامک)." onChange={(v) => { setSlugTouched(true); set("slug", v); }} />
      <SwitchField label="فعال" description="گروه غیرفعال و پرسش‌هایش در سایت دیده نمی‌شوند." checked={values.isActive} onChange={(v) => set("isActive", v)} />
    </FormDialog>
  );
}

function FaqDialog({ faq, groups, defaultGroupId, open, onClose }: { faq: FaqRow | null; groups: FaqGroupRow[]; defaultGroupId: number; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues({
    groupId: String(faq?.groupId ?? defaultGroupId),
    question: faq?.question ?? "",
    answer: faq?.answer ?? "",
    showOnHome: faq?.showOnHome ?? false,
    isActive: faq?.isActive ?? true,
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={faq ? "ویرایش پرسش" : "پرسش جدید"}
      size="lg"
      pending={pending}
      onSubmit={() =>
        run(() => saveFaq({ id: faq?.id, faqCategoryId: values.groupId, question: values.question, answer: values.answer, showOnHome: values.showOnHome, isActive: values.isActive }), {
          success: faq ? "پرسش ذخیره شد." : "پرسش اضافه شد.",
          onSuccess: onClose,
        })
      }
    >
      <TextField label="پرسش" required value={values.question} error={errors.question} maxLength={500} onChange={(v) => set("question", v)} placeholder="مثلاً سفارش چند روزه به دستم می‌رسد؟" />
      <TextAreaField label="پاسخ" required rows={6} value={values.answer} error={errors.answer} maxLength={5000} onChange={(v) => set("answer", v)} hint={`${fa(values.answer.length)} از ${fa(5000)} نویسه · پاسخ کوتاه و روشن بهتر خوانده می‌شود.`} />
      <SelectField label="گروه" required value={values.groupId} error={errors.faqCategoryId} options={groups.map((g) => ({ value: String(g.id), label: g.title }))} onChange={(v) => set("groupId", v)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SwitchField label="نمایش در صفحه‌ی اصلی" description="در بخش پرسش‌های پرتکرار صفحه‌ی اصلی هم می‌آید." checked={values.showOnHome} onChange={(v) => set("showOnHome", v)} />
        <SwitchField label="فعال" description="پرسش غیرفعال در سایت دیده نمی‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />
      </div>
    </FormDialog>
  );
}

// ── Screen ────────────────────────────────────────────────

type Editing = { kind: "group"; row: FaqGroupRow | null } | { kind: "faq"; row: FaqRow | null };

export function FaqView({ groups, activeGroupId, faqs, homeCount }: { groups: FaqGroupRow[]; activeGroupId: number | null; faqs: FaqRow[]; homeCount: number }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  const active = groups.find((g) => g.id === activeGroupId) ?? null;

  const openDialog = (next: Editing) => {
    setEditing(next);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function removeGroup(group: FaqGroupRow) {
    const ok = await confirm({
      title: `حذف گروه «${group.title}»`,
      description: group.count ? `${fa(group.count)} پرسش این گروه هم برای همیشه حذف می‌شوند. اگر فقط نمی‌خواهید دیده شوند، گروه را غیرفعال کنید.` : "این گروه برای همیشه حذف می‌شود.",
      confirmLabel: "حذف گروه",
    });
    if (ok) await run(() => deleteFaqGroup({ id: group.id }), { success: "گروه حذف شد." });
  }

  async function removeFaq(faq: FaqRow) {
    const ok = await confirm({ title: "حذف پرسش", description: `«${faq.question}» برای همیشه حذف می‌شود.`, confirmLabel: "حذف" });
    if (ok) await run(() => deleteFaq({ id: faq.id }), { success: "پرسش حذف شد." });
  }

  const moveGroup = (from: number, to: number) => run(() => reorderFaqGroups({ ids: swap(groups, from, to).map((g) => g.id) }), { success: false });
  const moveFaq = (from: number, to: number) => active && run(() => reorderFaqs({ groupId: active.id, ids: swap(faqs, from, to).map((f) => f.id) }), { success: false });

  return (
    <>
      <PageHeader
        title="سوالات متداول"
        description={<>پرسش‌ها در گروه‌ها مرتب می‌شوند. {fa(homeCount)} پرسش در صفحه‌ی اصلی نمایش داده می‌شود.</>}
        actions={
          <>
            <Button variant="outline" onClick={() => openDialog({ kind: "group", row: null })}><Plus />گروه</Button>
            <Button variant="brand" disabled={!active} onClick={() => openDialog({ kind: "faq", row: null })}><Plus />پرسش جدید</Button>
          </>
        }
      />

      {groups.length === 0 ? (
        <div className="rounded-2xl border bg-white">
          <EmptyState icon={MessageCircleQuestion} title="هنوز گروهی ندارید" text="پرسش‌ها داخل گروه‌هایی مثل «ارسال» یا «پرداخت» قرار می‌گیرند. اول یک گروه بسازید." action={<Button variant="outline" onClick={() => openDialog({ kind: "group", row: null })}><Plus />گروه جدید</Button>} />
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <nav aria-label="گروه‌های پرسش" className="overflow-hidden rounded-2xl border bg-white lg:sticky lg:top-20">
            <p className="border-b px-4 py-3 text-xs font-semibold text-muted-foreground">گروه‌ها</p>
            <ul className="divide-y">
              {groups.map((group, i) => {
                const current = group.id === activeGroupId;
                return (
                  <li key={group.id} className={cn("group/row flex items-center gap-1 pe-2 transition-colors", current ? "bg-accent/60" : "hover:bg-mist/60")}>
                    <Link href={`/admins/faq?group=${group.id}`} scroll={false} aria-current={current ? "page" : undefined} className="flex min-w-0 flex-1 items-center gap-2 py-3 ps-4">
                      <span className={cn("min-w-0 flex-1 truncate text-[0.8125rem]", current ? "font-semibold text-foreground" : "text-foreground/80", !group.isActive && "text-muted-foreground line-through decoration-1")}>{group.title}</span>
                      <span className={cn("rounded-full px-1.5 text-[0.65rem] font-semibold", current ? "bg-white text-brand" : "bg-secondary text-muted-foreground")}>{fa(group.count)}</span>
                    </Link>
                    <span className={cn("flex items-center", !current && "lg:opacity-0 lg:group-hover/row:opacity-100 lg:focus-within:opacity-100")}>
                      <button type="button" className={arrow} disabled={pending || i === 0} onClick={() => moveGroup(i, i - 1)} aria-label={`بالا بردن ${group.title}`}><ArrowUp className="size-3.5" /></button>
                      <button type="button" className={arrow} disabled={pending || i === groups.length - 1} onClick={() => moveGroup(i, i + 1)} aria-label={`پایین بردن ${group.title}`}><ArrowDown className="size-3.5" /></button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </nav>

          <section className="overflow-hidden rounded-2xl border bg-white" aria-labelledby="faq-group-title">
            {active && (
              <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <h2 id="faq-group-title" className="heading flex items-center gap-2 text-[0.95rem]">
                    {active.title}
                    {!active.isActive && <Badge>غیرفعال</Badge>}
                  </h2>
                  <p dir="ltr" className="text-end text-[0.7rem] text-muted-foreground">#{active.slug}</p>
                </div>
                <span className="flex items-center gap-0.5">
                  <IconAction label="ویرایش گروه" icon={Pencil} onClick={() => openDialog({ kind: "group", row: active })} />
                  <IconAction label="حذف گروه" icon={Trash2} tone="danger" onClick={() => removeGroup(active)} />
                </span>
              </header>
            )}

            {faqs.length === 0 ? (
              <EmptyState icon={MessageCircleQuestion} title="این گروه پرسشی ندارد" text="پرسش‌هایی را که مشتری‌ها زیاد می‌پرسند اینجا اضافه کنید." action={<Button variant="outline" onClick={() => openDialog({ kind: "faq", row: null })}><Plus />پرسش جدید</Button>} />
            ) : (
              <ol className="divide-y">
                {faqs.map((faq, i) => (
                  <li key={faq.id} className={cn("flex items-start gap-3 px-4 py-3.5 sm:px-5", !faq.isActive && "bg-mist/40")}>
                    <span className="flex shrink-0 flex-col pt-0.5">
                      <button type="button" className={arrow} disabled={pending || i === 0} onClick={() => moveFaq(i, i - 1)} aria-label="بالا بردن پرسش"><ArrowUp className="size-3.5" /></button>
                      <button type="button" className={arrow} disabled={pending || i === faqs.length - 1} onClick={() => moveFaq(i, i + 1)} aria-label="پایین بردن پرسش"><ArrowDown className="size-3.5" /></button>
                    </span>
                    <button type="button" onClick={() => openDialog({ kind: "faq", row: faq })} className="min-w-0 flex-1 text-start">
                      <span className={cn("flex flex-wrap items-center gap-2 text-[0.8125rem] font-semibold", faq.isActive ? "hover:text-brand" : "text-muted-foreground")}>
                        {faq.question}
                        {faq.showOnHome && <Badge tone="brand"><House className="size-3" aria-hidden="true" />صفحه‌ی اصلی</Badge>}
                        {!faq.isActive && <Badge>غیرفعال</Badge>}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-xs leading-6 text-muted-foreground">{faq.answer}</span>
                    </button>
                    <span className="flex shrink-0 items-center gap-1">
                      <Switch checked={faq.isActive} aria-label="فعال بودن پرسش" disabled={pending} onCheckedChange={(value) => run(() => toggleFaq({ id: faq.id, field: "isActive", value }), { success: value ? "پرسش فعال شد." : "پرسش غیرفعال شد." })} />
                      <IconAction label="ویرایش" icon={Pencil} onClick={() => openDialog({ kind: "faq", row: faq })} />
                      <IconAction label="حذف" icon={Trash2} tone="danger" onClick={() => removeFaq(faq)} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}

      {editing?.kind === "group" && <GroupDialog key={key} group={editing.row} open={open} onClose={() => setOpen(false)} />}
      {editing?.kind === "faq" && active && <FaqDialog key={key} faq={editing.row} groups={groups} defaultGroupId={active.id} open={open} onClose={() => setOpen(false)} />}
    </>
  );
}
