"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { ProductCard } from "@/data/types";

/*
 * Product cards the browser needs by id (cart, wishlist, compare, recently viewed).
 * Pages that already render a product prime the cache; anything missing is fetched
 * in one batched request. Ids the server no longer sells resolve to `null`.
 */

type Entry = ProductCard | null;

const cache = new Map<number, Entry>();
const listeners = new Set<() => void>();
let version = 0;
let queued = new Set<number>();
let timer: ReturnType<typeof setTimeout> | undefined;
const inFlight = new Set<number>();

function emit() {
  version++;
  for (const listener of listeners) listener();
}

export function primeProducts(cards: ProductCard[]) {
  let changed = false;
  for (const card of cards) {
    if (cache.get(card.id) !== card) {
      cache.set(card.id, card);
      changed = true;
    }
  }
  if (changed) emit();
}

async function flush() {
  timer = undefined;
  const ids = [...queued].filter((id) => !inFlight.has(id));
  queued = new Set();
  if (!ids.length) return;
  for (const id of ids) inFlight.add(id);
  try {
    for (let i = 0; i < ids.length; i += 60) {
      const chunk = ids.slice(i, i + 60);
      const response = await fetch(`/api/products?ids=${chunk.join(",")}`, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      const cards = (await response.json()) as ProductCard[];
      const found = new Set(cards.map((c) => c.id));
      for (const card of cards) cache.set(card.id, card);
      for (const id of chunk) if (!found.has(id)) cache.set(id, null);
    }
  } catch {
    // network trouble: leave the ids unresolved so the next render asks again
  } finally {
    for (const id of ids) inFlight.delete(id);
    emit();
  }
}

function request(ids: number[]) {
  let added = false;
  for (const id of ids) {
    if (!cache.has(id) && !inFlight.has(id) && !queued.has(id)) {
      queued.add(id);
      added = true;
    }
  }
  if (added && !timer) timer = setTimeout(flush, 0);
}

/** Fetches the cards again (before checkout, for example); the cached ones stay visible meanwhile. */
export function refreshProducts(ids: number[]) {
  for (const id of ids) if (!inFlight.has(id)) queued.add(id);
  if (!timer) timer = setTimeout(flush, 0);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Cards for the ids in order (missing ones skipped), and whether every id has resolved. */
export function useProducts(ids: number[]) {
  const key = ids.join(",");
  const snapshot = useSyncExternalStore(subscribe, () => version, () => -1);

  useEffect(() => {
    if (key) request(key.split(",").map(Number));
  }, [key]);

  return useMemo(() => {
    const list = key ? key.split(",").map(Number) : [];
    const products: ProductCard[] = [];
    let loaded = snapshot >= 0;
    for (const id of list) {
      const entry = cache.get(id);
      if (entry === undefined) loaded = false;
      else if (entry) products.push(entry);
    }
    const byId = new Map(products.map((p) => [p.id, p]));
    return { products, byId, loaded };
  }, [key, snapshot]);
}
