"use client";

import { createContext, use, useMemo } from "react";
import type { Category } from "@/data/types";
import type { ShellData } from "@/server/queries/storefront";

type StorefrontValue = ShellData & { categoryBySlug: Record<string, Category> };

const StorefrontContext = createContext<StorefrontValue | null>(null);

/** Site settings, categories and shipping methods from the database, shared with every client component. */
export function StorefrontProvider({ data, children }: { data: ShellData; children: React.ReactNode }) {
  const value = useMemo(() => ({ ...data, categoryBySlug: Object.fromEntries(data.categories.map((c) => [c.slug, c])) }), [data]);
  return <StorefrontContext value={value}>{children}</StorefrontContext>;
}

export function useStorefront() {
  const value = use(StorefrontContext);
  if (!value) throw new Error("useStorefront must be used inside <StorefrontProvider>");
  return value;
}

export const useSite = () => useStorefront().site;
