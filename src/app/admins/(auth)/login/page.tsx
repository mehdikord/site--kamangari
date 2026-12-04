import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Mark } from "@/components/brand/logo";
import { currentAdmin } from "@/server/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "ورود به پنل" };

export default async function AdminLoginPage({ searchParams }: PageProps<"/admins/login">) {
  if (await currentAdmin()) redirect("/admins");
  const next = (await searchParams).next;

  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex items-center justify-center bg-white px-5 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <Mark className="size-11" />
          <h1 className="heading mt-6 text-2xl">ورود به پنل مدیریت</h1>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">با شماره‌ی موبایل و رمز عبور حساب مدیریت وارد شوید.</p>
          <LoginForm next={typeof next === "string" ? next : undefined} />
        </div>
      </section>

      <section aria-hidden="true" className="relative hidden overflow-hidden bg-carbon lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_70%_75%,rgb(255_122_69/0.38),transparent_70%),radial-gradient(ellipse_45%_40%_at_20%_15%,rgb(127_176_255/0.14),transparent_70%)]" />
        <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgb(255_255_255)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255)_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <p className="heading text-sm tracking-wide text-white/60">کمانگری · مدیریت فروشگاه</p>
          <div className="max-w-md">
            <p className="heading text-[2rem] leading-[1.45]">سفارش‌ها، محصولات و محتوای فروشگاه، در یک میز کار.</p>
            <ul className="mt-8 grid grid-cols-3 gap-3 text-xs text-white/70">
              {["کاتالوگ و موجودی", "سفارش و ارسال", "رسانه و محتوا"].map((label) => (
                <li key={label} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3 backdrop-blur-sm">{label}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
