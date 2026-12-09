import type { Metadata } from "next";
import { Suspense } from "react";
import { Heart, MapPinned, PackageSearch } from "lucide-react";
import { LoginForm } from "@/components/account/login-form";
import { Mark } from "@/components/brand/logo";
import { Loading } from "@/components/shared/loading";

export const metadata: Metadata = { title: "ورود یا ثبت‌نام", robots: { index: false, follow: false } };

const PERKS = [
  [PackageSearch, "پیگیری لحظه‌ای سفارش‌ها و دسترسی به همه‌ی فاکتورها"],
  [MapPinned, "نشانی‌های ذخیره‌شده برای ثبت سفارش در چند ثانیه"],
  [Heart, "علاقه‌مندی‌هایی که روی همه‌ی دستگاه‌هایتان همراهتان است"],
] as const;

export default function LoginPage() {
  return (
    <div className="shell py-3 lg:py-6">
      <div className="grid overflow-hidden rounded-[1.75rem] border bg-white lg:min-h-[36rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="flex items-center justify-center px-5 py-10 sm:px-10 lg:py-14">
          <div className="w-full max-w-sm">
            <Mark className="mb-8 size-11" />
            <Suspense fallback={<Loading />}>
              <LoginForm />
            </Suspense>
          </div>
        </div>

        <aside aria-label="مزایای حساب کاربری" className="ember hidden flex-col justify-between p-10 lg:flex xl:p-12">
          <p className="max-w-[16ch] text-[2rem] leading-[1.35] font-extrabold heading">یک حساب، همه‌ی خریدهایتان.</p>
          <ul className="space-y-5">
            {PERKS.map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-4 text-sm text-white/85">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/8 ring-1 ring-white/12">
                  <Icon className="size-4.5 text-flare" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
