"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { useShop } from "@/lib/store";
import { logoutUser } from "@/server/account-actions";

export function useLogout() {
  const router = useRouter();
  const clear = useShop((s) => s.logout);
  const [pending, start] = useTransition();
  const logout = () =>
    start(async () => {
      await logoutUser();
      clear();
      toast("از حساب کاربری خارج شدید");
      router.replace("/");
      router.refresh();
    });
  return { logout, pending };
}

export function LogoutButton({ className, iconOnly }: { className?: string; iconOnly?: boolean }) {
  const { logout, pending } = useLogout();
  const Icon = pending ? LoaderCircle : LogOut;
  return (
    <button type="button" onClick={logout} disabled={pending} aria-label={iconOnly ? "خروج از حساب" : undefined} className={cn("flex items-center gap-3 text-danger disabled:opacity-60", className)}>
      <Icon className={cn("size-4.5", pending && "animate-spin")} aria-hidden="true" />
      {!iconOnly && "خروج از حساب"}
    </button>
  );
}
