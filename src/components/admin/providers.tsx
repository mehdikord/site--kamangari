"use client";

import { MotionConfig } from "motion/react";
import { Direction, Tooltip } from "radix-ui";
import { Toaster } from "@/components/ui/sonner";
import { ConfirmProvider } from "./confirm";

export function AdminProviders({ children }: { children: React.ReactNode }) {
  return (
    <Direction.Provider dir="rtl">
      <MotionConfig reducedMotion="user">
        <Tooltip.Provider delayDuration={250}>
          <ConfirmProvider>{children}</ConfirmProvider>
        </Tooltip.Provider>
        <Toaster dir="rtl" position="bottom-left" richColors closeButton style={{ fontFamily: "inherit" }} />
      </MotionConfig>
    </Direction.Provider>
  );
}
