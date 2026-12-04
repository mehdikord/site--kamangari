"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, ShieldUser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useConfirm } from "@/components/admin/confirm";
import { SwitchField, TextField, useFormValues } from "@/components/admin/fields";
import { FormDialog } from "@/components/admin/form-dialog";
import { RowActions } from "@/components/admin/row-actions";
import { Table, Td, Th, Tr } from "@/components/admin/table";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { fa, faDate, faText } from "@/lib/format";
import { deleteAdmin, saveAdmin, toggleAdmin } from "./actions";

export interface AdminRow {
  id: number;
  name: string;
  phone: string;
  isActive: boolean;
  lastLoginAt: number | null;
  lastLoginIp: string;
  sessions: number;
  createdAt: number;
  self: boolean;
}

function AdminDialog({ admin, open, onClose }: { admin: AdminRow | null; open: boolean; onClose: () => void }) {
  const { run, pending, errors } = useAction();
  const { values, set } = useFormValues({ name: admin?.name ?? "", phone: admin?.phone ?? "", password: "", isActive: admin?.isActive ?? true });
  const self = !!admin?.self;

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="sm"
      title={admin ? `ویرایش «${admin.name}»` : "مدیر جدید"}
      description={admin ? undefined : "مدیر با شماره‌ی موبایل و رمز عبور وارد پنل می‌شود."}
      pending={pending}
      onSubmit={() =>
        run(() => saveAdmin({ id: admin?.id, name: values.name, phone: values.phone, password: values.password, isActive: values.isActive }), {
          success: admin ? "اطلاعات مدیر ذخیره شد." : "مدیر جدید اضافه شد.",
          onSuccess: onClose,
        })
      }
    >
      <TextField label="نام" required value={values.name} onChange={(v) => set("name", v)} error={errors.name} maxLength={100} autoComplete="off" />
      <TextField label="شماره‌ی موبایل" required dir="ltr" inputMode="tel" value={values.phone} onChange={(v) => set("phone", v)} error={errors.phone} maxLength={20} placeholder="09xxxxxxxxx" autoComplete="off" />
      {self ? (
        <p className="rounded-xl bg-mist px-3.5 py-3 text-xs leading-6 text-muted-foreground">
          رمز عبور خودتان را از صفحه‌ی <Link href="/admins/profile" className="font-semibold text-brand hover:underline">حساب من</Link> تغییر دهید.
        </p>
      ) : (
        <TextField
          label={admin ? "رمز عبور جدید" : "رمز عبور"}
          required={!admin}
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={values.password}
          onChange={(v) => set("password", v)}
          error={errors.password}
          maxLength={128}
          hint={admin ? "خالی بماند تا رمز فعلی تغییر نکند. با تغییر رمز، این مدیر از همه‌ی دستگاه‌ها خارج می‌شود." : "دست‌کم ۸ نویسه، شامل حرف انگلیسی و عدد."}
        />
      )}
      {!self && <SwitchField label="فعال" description="مدیر غیرفعال نمی‌تواند وارد پنل شود و نشست‌هایش بسته می‌شود." checked={values.isActive} onChange={(v) => set("isActive", v)} />}
    </FormDialog>
  );
}

export function AdminsView({ rows }: { rows: AdminRow[] }) {
  const confirm = useConfirm();
  const { run } = useAction();
  const [editing, setEditing] = useState<AdminRow | null>(null);
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);

  const openDialog = (admin: AdminRow | null) => {
    setEditing(admin);
    setKey((k) => k + 1);
    setOpen(true);
  };

  async function remove(admin: AdminRow) {
    const ok = await confirm({ title: `حذف «${admin.name}»`, description: "دسترسی این مدیر به پنل برای همیشه حذف می‌شود. نوشته‌ها و سوابق او باقی می‌مانند.", confirmLabel: "حذف مدیر" });
    if (ok) await run(() => deleteAdmin({ id: admin.id }), { success: "مدیر حذف شد." });
  }

  return (
    <>
      <PageHeader title="مدیران" description="افرادی که به پنل مدیریت دسترسی دارند." actions={<Button variant="brand" onClick={() => openDialog(null)}><Plus />مدیر جدید</Button>} />
      <div className="overflow-hidden rounded-2xl border bg-white">
        {rows.length === 0 ? (
          <EmptyState icon={ShieldUser} title="مدیری ثبت نشده" />
        ) : (
          <Table>
            <thead>
              <tr><Th>مدیر</Th><Th>آخرین ورود</Th><Th>نشست‌های فعال</Th><Th>عضویت</Th><Th>فعال</Th><Th className="w-24"><span className="sr-only">عملیات</span></Th></tr>
            </thead>
            <tbody>
              {rows.map((admin) => (
                <Tr key={admin.id}>
                  <Td>
                    <button type="button" onClick={() => openDialog(admin)} className="flex items-center gap-3 text-start">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-carbon text-xs font-bold text-white">{admin.name.trim().charAt(0) || "؟"}</span>
                      <span>
                        <span className="flex items-center gap-2 font-semibold hover:text-brand">{admin.name}{admin.self && <Badge tone="brand" className="h-5">شما</Badge>}</span>
                        <span dir="ltr" className="block text-end text-[0.7rem] text-muted-foreground">{faText(admin.phone)}</span>
                      </span>
                    </button>
                  </Td>
                  <Td className="text-xs text-muted-foreground">
                    {admin.lastLoginAt ? (
                      <>
                        {faDate(admin.lastLoginAt)}
                        {admin.lastLoginIp && <span dir="ltr" className="block text-end font-mono text-[0.68rem]">{admin.lastLoginIp}</span>}
                      </>
                    ) : "هنوز وارد نشده"}
                  </Td>
                  <Td>{fa(admin.sessions)}</Td>
                  <Td className="text-xs text-muted-foreground">{faDate(admin.createdAt)}</Td>
                  <Td>
                    {admin.self ? <Badge tone="success">فعال</Badge> : <Switch
                      checked={admin.isActive}
                      aria-label={`فعال بودن ${admin.name}`}
                      onCheckedChange={(isActive) => run(() => toggleAdmin({ id: admin.id, isActive }), { success: isActive ? "مدیر فعال شد." : "مدیر غیرفعال شد و از پنل خارج شد." })}
                    />}
                  </Td>
                  <Td><RowActions onEdit={() => openDialog(admin)} onDelete={admin.self ? undefined : () => remove(admin)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
      <AdminDialog key={key} admin={editing} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
