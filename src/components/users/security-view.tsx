"use client";

import { useTransition } from "react";
import { LaptopMinimal, LoaderCircle, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import type { DeviceSession } from "@/lib/account";
import { fa, faDate, faText } from "@/lib/format";
import { revokeDevice, revokeOtherDevices } from "@/server/account-actions";
import { LogoutButton } from "./logout-button";
import { PanelHead } from "./ui";

type Device = DeviceSession & { mobile: boolean };

function DeviceRow({ device }: { device: Device }) {
  const [pending, start] = useTransition();
  const Icon = device.mobile ? Smartphone : LaptopMinimal;
  return (
    <li className={cn("flex items-center gap-3 p-3.5 sm:p-4", pending && "opacity-50")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", device.current ? "bg-carbon text-flare" : "bg-mist text-muted-foreground")}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] font-bold">
          {device.browser} روی {device.device}
          {device.current && <span className="rounded-full bg-[#e3f4f2] px-2 py-0.5 text-[0.65rem] text-success">همین دستگاه</span>}
        </p>
        <p className="text-xs text-muted-foreground">
          آخرین فعالیت {faDate(device.lastActivityAt)}
          {device.ip && <span className="max-sm:hidden">، آی‌پی <span dir="ltr">{faText(device.ip)}</span></span>}
        </p>
      </div>
      {device.current ? (
        <LogoutButton className="h-9 rounded-lg px-3 text-xs hover:bg-[#fdecea] [&_svg]:size-4" />
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          className="rounded-lg"
          onClick={() =>
            start(async () => {
              const result = await revokeDevice({ id: device.id });
              if (result.ok) toast.success("دستگاه از حساب خارج شد");
              else toast.error(result.error);
            })
          }
        >
          خروج دستگاه
        </Button>
      )}
    </li>
  );
}

export function SecurityView({ devices }: { devices: Device[] }) {
  const [pending, start] = useTransition();
  const others = devices.filter((d) => !d.current).length;
  return (
    <div>
      <PanelHead title="دستگاه‌ها و امنیت" text="دستگاه‌هایی که الان با حساب شما وارد شده‌اند. دستگاهی را که نمی‌شناسید از حساب خارج کنید.">
        {others > 0 && (
          <Button
            variant="outline"
            disabled={pending}
            className="h-10 rounded-xl text-danger hover:text-danger"
            onClick={() =>
              start(async () => {
                const result = await revokeOtherDevices({});
                if (result.ok) toast.success(`${fa(result.data)} دستگاه دیگر از حساب خارج شد`);
                else toast.error(result.error);
              })
            }
          >
            {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            خروج همه‌ی دستگاه‌های دیگر
          </Button>
        )}
      </PanelHead>

      <ul className="divide-y rounded-2xl border">
        {devices.map((device) => (
          <DeviceRow key={device.id} device={device} />
        ))}
      </ul>

      <div className="mt-5 flex gap-3 rounded-2xl bg-mist p-4 text-xs leading-6">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
        <p>
          ورود به حساب فقط با کد یک‌بارمصرفی است که به موبایل شما پیامک می‌شود؛ رمز عبوری وجود ندارد که لو برود. کمانگری هیچ‌وقت کد ورود را از شما نمی‌پرسد، آن را به کسی ندهید.
        </p>
      </div>
    </div>
  );
}
