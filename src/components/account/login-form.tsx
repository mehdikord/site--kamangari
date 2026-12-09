"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, LoaderCircle, Pencil, Smartphone, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { digitsOnly, faPlain, faText, normalizeMobile } from "@/lib/format";
import { useReady, useShop, syncSession } from "@/lib/store";
import { requestOtp, saveName, verifyOtp } from "@/server/account-actions";

const CODE_LENGTH = 6;

// only same-site paths: "//host" and friends must not pass
const safeNext = (value: string | null) => (value && /^\/(?!\/)[\w\-/]*(\?[\w=&%\-.]*)?$/.test(value) ? value : "/users");

type Step = "phone" | "code" | "name";

const slide = {
  initial: { opacity: 0, x: -28 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 28 },
  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
};

function useCountdown(deadline: number) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [deadline]);
  return left;
}

const clock = (seconds: number) => `${faPlain(Math.floor(seconds / 60))}:${faPlain(seconds % 60).padStart(2, "۰")}`;

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const ready = useReady();
  const user = useShop((s) => s.user);
  const signIn = useShop((s) => s.signIn);

  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [testCode, setTestCode] = useState<string | null>(null);
  const [names, setNames] = useState({ firstName: "", lastName: "" });
  const [error, setError] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [pending, start] = useTransition();
  const resendIn = useCountdown(resendAt);
  const expiresIn = useCountdown(expiresAt);

  function finish(welcome: string) {
    toast.success(welcome);
    void syncSession();
    router.replace(next);
    router.refresh();
  }

  function send(number: string) {
    setError("");
    start(async () => {
      const result = await requestOtp({ mobile: number });
      if (!result.ok) return setError(result.fieldErrors?.mobile ?? result.error);
      setMobile(result.data.mobile);
      setTestCode(result.data.testCode);
      setCode("");
      setResendAt(Date.now() + result.data.resendIn * 1000);
      setExpiresAt(Date.now() + result.data.expiresIn * 1000);
      setStep("code");
    });
  }

  function verify(value: string) {
    if (value.length < CODE_LENGTH) return setError("کد شش‌رقمی را کامل وارد کنید.");
    setError("");
    start(async () => {
      const result = await verifyOtp({ mobile, code: value });
      if (!result.ok) {
        setCode("");
        setError(result.error);
        if (result.fieldErrors?.code === "expired") setExpiresAt(Date.now());
        return;
      }
      const { user: signedIn, isNew, needsName } = result.data;
      signIn(signedIn, []);
      if (needsName) {
        setStep("name");
        if (isNew) toast.success("حساب کاربری شما ساخته شد");
        return;
      }
      finish(`خوش آمدید، ${signedIn.firstName}`);
    });
  }

  function submitName() {
    setError("");
    start(async () => {
      const result = await saveName(names);
      if (!result.ok) return setError(Object.values(result.fieldErrors ?? {})[0] ?? result.error);
      signIn(result.data, []);
      finish(`خوش آمدید، ${result.data.firstName}`);
    });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    if (step === "code") return verify(code);
    if (step === "name") return submitName();
    const number = normalizeMobile(phone);
    if (number) send(number);
    else setError("شماره‌ی موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.");
  }

  if (ready && user && step === "phone") {
    return (
      <div>
        <span className="grid size-12 place-items-center rounded-2xl bg-mist">
          <UserRound className="size-5" aria-hidden="true" />
        </span>
        <h1 className="heading mt-4 text-xl">شما وارد شده‌اید</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          با شماره‌ی <span dir="ltr" className="font-semibold text-foreground">{faText(user.mobile)}</span>
        </p>
        <Button asChild size="lg" variant="brand" className="mt-6 h-12 w-full rounded-xl">
          <Link href={next}>ادامه</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} {...slide}>
          {step === "phone" && (
            <>
              <h1 className="heading text-xl lg:text-2xl">ورود یا ثبت‌نام</h1>
              <p className="mt-1.5 text-sm leading-7 text-muted-foreground">شماره‌ی موبایلتان را وارد کنید تا کد تأیید برایتان پیامک شود. اگر حساب ندارید، همین‌جا ساخته می‌شود.</p>
              <label htmlFor="login-phone" className="mt-7 mb-2 block text-xs font-semibold">شماره‌ی موبایل</label>
              <div dir="ltr" className="relative">
                <Smartphone className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="login-phone"
                  value={phone}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  autoFocus
                  maxLength={18}
                  placeholder="۰۹۱۲ ۱۲۳ ۴۵۶۷"
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setError("");
                  }}
                  className="h-14 rounded-xl pl-12 text-lg tracking-[0.12em] placeholder:tracking-normal"
                />
              </div>
            </>
          )}

          {step === "code" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setError("");
                }}
                className="-ms-2 mb-3 flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-mist hover:text-foreground"
              >
                <ArrowRight className="size-4" aria-hidden="true" />
                بازگشت
              </button>
              <h1 className="heading text-xl lg:text-2xl">کد تأیید را وارد کنید</h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
                کد شش‌رقمی به <span dir="ltr" className="font-bold text-foreground">{faText(mobile)}</span> پیامک شد.
                <button
                  type="button"
                  className="inline-flex items-center gap-1 py-1 font-semibold text-brand"
                  onClick={() => {
                    setStep("phone");
                    setError("");
                  }}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  ویرایش شماره
                </button>
              </p>
              <div dir="ltr" className="mt-7 flex justify-center">
                <InputOTP
                  maxLength={CODE_LENGTH}
                  value={code}
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="^[0-9۰-۹٠-٩]+$"
                  pasteTransformer={digitsOnly}
                  aria-label="کد تأیید"
                  disabled={pending}
                  onChange={(value) => {
                    const clean = digitsOnly(value);
                    setCode(clean);
                    setError("");
                    if (clean.length === CODE_LENGTH) verify(clean);
                  }}
                >
                  <InputOTPGroup className="gap-1.5 sm:gap-2">
                    {Array.from({ length: CODE_LENGTH }, (_, i) => (
                      <InputOTPSlot key={i} index={i} aria-invalid={!!error} className="h-14 w-11 rounded-xl border text-xl sm:w-12" />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>{expiresIn > 0 ? <>اعتبار کد: <span dir="ltr" className="font-semibold text-foreground tabular-nums">{clock(expiresIn)}</span></> : "اعتبار کد تمام شده است"}</span>
                {resendIn > 0 ? (
                  <span>
                    ارسال دوباره تا <span dir="ltr" className="tabular-nums">{clock(resendIn)}</span>
                  </span>
                ) : (
                  <button type="button" disabled={pending} onClick={() => send(mobile)} className="py-1 font-semibold text-brand disabled:opacity-50">
                    دریافت کد جدید
                  </button>
                )}
              </div>
              {testCode && (
                <p className="mt-4 flex items-center gap-2 rounded-xl border border-dashed border-flare/50 bg-accent px-3 py-2.5 text-xs">
                  <KeyRound className="size-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>
                    پیامک هنوز فعال نشده است. کد آزمایشی: <span dir="ltr" className="font-bold tracking-widest">{faText(testCode)}</span>
                  </span>
                </p>
              )}
            </>
          )}

          {step === "name" && (
            <>
              <h1 className="heading text-xl lg:text-2xl">به کمانگری خوش آمدید</h1>
              <p className="mt-1.5 text-sm leading-7 text-muted-foreground">نامتان را بنویسید تا فاکتورها و مرسوله‌ها به نام خودتان صادر شوند.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ["firstName", "نام", "given-name"],
                    ["lastName", "نام خانوادگی", "family-name"],
                  ] as const
                ).map(([key, label, auto], i) => (
                  <div key={key}>
                    <label htmlFor={`login-${key}`} className="mb-2 block text-xs font-semibold">{label}</label>
                    <Input
                      id={`login-${key}`}
                      value={names[key]}
                      autoComplete={auto}
                      autoFocus={i === 0}
                      maxLength={100}
                      onChange={(e) => {
                        setNames((current) => ({ ...current, [key]: e.target.value }));
                        setError("");
                      }}
                      className="h-12 rounded-xl"
                    />
                  </div>
                ))}
              </div>
            </>
          )}

          <p id="login-error" role="alert" className="min-h-8 pt-2 text-xs text-danger">{error}</p>

          <Button type="submit" size="lg" variant="brand" disabled={pending} className="h-13 w-full rounded-xl text-sm">
            {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            {step === "phone" ? "دریافت کد تأیید" : step === "code" ? "تأیید و ورود" : "ذخیره و ادامه"}
          </Button>

          {step === "phone" && (
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              ورود به معنای پذیرش <Link href="/terms" className="font-semibold text-foreground underline underline-offset-4">قوانین و مقررات</Link> و تأیید سن بالای ۱۸ سال است.
            </p>
          )}
          {step === "name" && (
            <button type="button" onClick={() => finish("خوش آمدید")} className="mt-3 w-full py-2 text-xs text-muted-foreground hover:text-foreground">
              بعداً تکمیل می‌کنم
            </button>
          )}
        </motion.div>
      </AnimatePresence>
    </form>
  );
}
