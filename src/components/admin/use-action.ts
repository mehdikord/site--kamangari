"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export type FieldErrors = Record<string, string>;
export type ActionResult<T> = { ok: true; data: T; message?: string } | { ok: false; error: string; fieldErrors?: FieldErrors };

interface RunOptions<T> {
  /** Toast shown on success; pass false for none. */
  success?: string | false;
  /** Re-render the current server page afterwards (default true). */
  refresh?: boolean;
  onSuccess?: (data: T) => void;
}

/**
 * Runs an admin Server Action with a pending flag, field errors, toasts and a refresh of the
 * server-rendered page, so every form and button behaves the same way.
 */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});

  function run<T>(call: () => Promise<ActionResult<T>>, { success = "تغییرات ذخیره شد.", refresh = true, onSuccess }: RunOptions<T> = {}) {
    return new Promise<T | undefined>((resolve) => {
      start(async () => {
        try {
          const result = await call();
          if (!result.ok) {
            setErrors(result.fieldErrors ?? {});
            toast.error(result.error);
            resolve(undefined);
            return;
          }
          setErrors({});
          if (success) toast.success(result.message ?? success);
          onSuccess?.(result.data);
          if (refresh) router.refresh();
          resolve(result.data);
        } catch {
          toast.error("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
          resolve(undefined);
        }
      });
    });
  }

  return { run, pending, errors, setErrors, clearError: (key: string) => setErrors(({ [key]: _, ...rest }) => rest) };
}
