"use client";

import { useEffect, useRef } from "react";

/**
 * Page-form behaviour shared by long forms: warns before leaving with unsaved changes and
 * submits the form on Ctrl/⌘+S. Returns the ref to attach to the <form>.
 */
export function useFormGuard(dirty: boolean) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return formRef;
}

/** Scrolls the first invalid field into view after a failed save. */
export function revealFirstError() {
  requestAnimationFrame(() => document.querySelector("[aria-invalid=true], [role=alert]")?.scrollIntoView({ behavior: "smooth", block: "center" }));
}
