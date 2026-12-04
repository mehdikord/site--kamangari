"use client";

import { useState } from "react";
import { LoaderCircle, LogOut, Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/admin/confirm";
import { TextField } from "@/components/admin/fields";
import { IconAction } from "@/components/admin/row-actions";
import { Badge, Card, PageHeader } from "@/components/admin/ui";
import { useAction } from "@/components/admin/use-action";
import { faDate, faText } from "@/lib/format";
import { changePassword, revokeOtherSessions, revokeSession, updateProfile } from "./actions";

export interface SessionRow {
  id: number;
  ip: string;
  userAgent: string;
  lastActivityAt: number;
  createdAt: number;
  current: boolean;
}

/** "Chrome · Windows" from a user-agent string; good enough to recognise one's own devices. */
function describeAgent(ua: string) {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "مرورگر ناشناس";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return { label: os ? `${browser} · ${os}` : browser, mobile: /Android|iPhone|iPad|Mobile/.test(ua) };
}

function NameCard({ name, phone }: { name: string; phone: string }) {
  const { run, pending, errors } = useAction();
  const [value, setValue] = useState(name);
  return (
    <Card title="اطلاعات حساب">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateProfile({ name: value }), { success: "نام ذخیره شد." });
        }}
      >
        <TextField label="نام" required value={value} onChange={setValue} error={errors.name} maxLength={100} />
        <TextField label="شماره‌ی موبایل (نام کاربری)" dir="ltr" value={faText(phone)} onChange={() => {}} readOnly disabled hint="برای تغییر شماره، از مدیر دیگری بخواهید آن را در بخش مدیران ویرایش کند." />
        <div className="flex justify-end">
          <Button type="submit" variant="brand" disabled={pending || value.trim() === name}>
            {pending && <LoaderCircle className="animate-spin" />}
            ذخیره
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const { run, pending, errors } = useAction();
  const empty = { current: "", password: "", confirm: "" };
  const [values, setValues] = useState(empty);
  const set = (key: keyof typeof empty) => (v: string) => setValues((s) => ({ ...s, [key]: v }));
  return (
    <Card title="تغییر رمز عبور" description="با تغییر رمز، از همه‌ی دستگاه‌های دیگر خارج می‌شوید.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => changePassword(values), { success: "رمز عبور تغییر کرد.", onSuccess: () => setValues(empty) });
        }}
      >
        <TextField label="رمز عبور فعلی" type="password" dir="ltr" autoComplete="current-password" required value={values.current} onChange={set("current")} error={errors.current} maxLength={128} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="رمز عبور جدید" type="password" dir="ltr" autoComplete="new-password" required value={values.password} onChange={set("password")} error={errors.password} maxLength={128} hint="دست‌کم ۸ نویسه، شامل حرف انگلیسی و عدد." />
          <TextField label="تکرار رمز جدید" type="password" dir="ltr" autoComplete="new-password" required value={values.confirm} onChange={set("confirm")} error={errors.confirm} maxLength={128} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="brand" disabled={pending || !values.current || !values.password}>
            {pending && <LoaderCircle className="animate-spin" />}
            تغییر رمز
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SessionsCard({ sessions }: { sessions: SessionRow[] }) {
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const others = sessions.filter((s) => !s.current).length;

  return (
    <Card
      title="نشست‌های فعال"
      description="دستگاه‌هایی که اکنون با حساب شما وارد پنل هستند."
      actions={
        others > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={async () => {
              if (await confirm({ title: "خروج از دستگاه‌های دیگر", description: "همه‌ی نشست‌ها به جز همین مرورگر بسته می‌شوند.", confirmLabel: "خروج از همه" })) {
                await run(() => revokeOtherSessions({}), { success: "از دستگاه‌های دیگر خارج شدید." });
              }
            }}
          >
            خروج از بقیه
          </Button>
        )
      }
      bodyClassName="p-0"
    >
      <ul className="max-h-[32rem] divide-y overflow-y-auto">
        {sessions.map((s) => {
          const agent = describeAgent(s.userAgent);
          const Icon = agent.mobile ? Smartphone : Monitor;
          return (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mist text-muted-foreground"><Icon className="size-4.5" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] font-semibold" title={s.userAgent}>
                  {agent.label}
                  {s.current && <Badge tone="success" className="h-5">همین دستگاه</Badge>}
                </p>
                <p className="mt-0.5 text-[0.7rem] text-muted-foreground">
                  {s.ip && <bdi className="font-mono">{s.ip}</bdi>}
                  {s.ip && " · "}
                  آخرین فعالیت {faDate(s.lastActivityAt)}
                </p>
              </div>
              {!s.current && <IconAction label="بستن این نشست" icon={LogOut} tone="danger" disabled={pending} onClick={() => run(() => revokeSession({ id: s.id }), { success: "نشست بسته شد." })} />}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function ProfileView({ name, phone, createdAt, sessions }: { name: string; phone: string; createdAt: number; sessions: SessionRow[] }) {
  return (
    <>
      <PageHeader title="حساب من" description={`عضو از ${faDate(createdAt)}`} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <NameCard name={name} phone={phone} />
          <PasswordCard />
        </div>
        <SessionsCard sessions={sessions} />
      </div>
    </>
  );
}
