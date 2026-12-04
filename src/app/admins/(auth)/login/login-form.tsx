"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle, LogIn, OctagonAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [visible, setVisible] = useState(false);

  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}

      <div>
        <label htmlFor="phone" className="mb-1.5 block text-xs font-semibold">شماره‌ی موبایل</label>
        <Input id="phone" name="phone" type="tel" inputMode="tel" dir="ltr" autoComplete="username" placeholder="09120000000" defaultValue={state.phone} required autoFocus className="text-left" aria-invalid={!!state.error} aria-describedby={state.error ? "login-error" : undefined} />
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-xs font-semibold">رمز عبور</label>
        <div className="relative">
          <Input id="password" name="password" type={visible ? "text" : "password"} dir="ltr" autoComplete="current-password" required className="pe-11 text-left" aria-invalid={!!state.error} aria-describedby={state.error ? "login-error" : undefined} />
          <button type="button" onClick={() => setVisible((v) => !v)} aria-label={visible ? "پنهان کردن رمز" : "نمایش رمز"} className="absolute inset-y-0 end-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground">
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      {state.error && (
        <p id="login-error" role="alert" className="flex items-start gap-2 rounded-xl bg-danger/8 px-3 py-2.5 text-xs leading-6 text-danger">
          <OctagonAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      )}

      <Button type="submit" size="lg" variant="brand" className="w-full" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : <LogIn />}
        ورود
      </Button>
    </form>
  );
}
