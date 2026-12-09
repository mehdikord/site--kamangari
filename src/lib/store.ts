"use client";

import { useMemo, useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { useStorefront } from "@/components/storefront-context";
import { mergeFavorites, setFavorite } from "@/server/account-actions";
import type { SessionInfo } from "./account";
import { useProducts } from "./catalog-client";
import { getTotals, priceLines, type CartLine, type CouponInfo } from "./pricing";

/*
 * Browser-side state: the cart, saved lists and the buyer's own order references.
 * Prices, stock and coupons always come from the server, which recomputes everything when an order is placed.
 */

/** A guest's last checkout details, remembered on this device to fill the next checkout. */
export interface Customer {
  firstName: string;
  lastName: string;
  mobile: string;
  provinceId: number;
  cityId: number;
  address: string;
  postalCode: string;
  note: string;
}

/** Enough to list an order and open it again; the details stay on the server. */
export interface OrderRef {
  code: string;
  key: string;
  createdAt: number;
  total: number;
  images: string[];
}

interface ShopState {
  cart: CartLine[];
  coupon: CouponInfo | null;
  wishlist: number[];
  compare: number[];
  recent: number[];
  /** The signed-in customer, mirrored from the server session (see syncSession). */
  user: SessionInfo | null;
  customer: Customer | null;
  orders: OrderRef[];
  /** Adds within the given stock; returns how many units fitted. */
  add: (product: { id: number; stock: number }, option: string, qty?: number) => number;
  setQty: (product: { id: number; stock: number }, option: string, qty: number) => void;
  remove: (id: number, option: string) => void;
  restore: (line: CartLine, index: number) => void;
  clear: () => void;
  setCoupon: (coupon: CouponInfo | null) => void;
  toggleWish: (id: number) => void;
  /** False when four products are already being compared. */
  toggleCompare: (id: number) => boolean;
  view: (id: number) => void;
  /** After a sign-in or a session check: keeps the wishlist in step with the account's favorites. */
  signIn: (user: SessionInfo, favorites: number[]) => void;
  /** Clears what belongs to the account; the server session is ended separately. */
  logout: () => void;
  rememberOrder: (order: OrderRef, customer: Customer) => void;
  /** Takes what was paid for out of the cart; anything added afterwards stays. */
  removePurchased: (items: CartLine[]) => void;
}

const reservedElsewhere = (cart: CartLine[], id: number, option: string) =>
  cart.reduce((sum, l) => (l.id === id && l.option !== option ? sum + l.qty : sum), 0);

// Private windows and blocked site data must not break the shop.
const safeStorage: StateStorage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // storage unavailable: the session continues in memory
    }
  },
  removeItem(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // storage unavailable
    }
  },
};

export const STORAGE_KEY = "kamangiri-shop-v2";

export const useShop = create<ShopState>()(
  persist(
    (set, get) => ({
      cart: [],
      coupon: null,
      wishlist: [],
      compare: [],
      recent: [],
      user: null,
      customer: null,
      orders: [],

      add(product, option, qty = 1) {
        const { cart } = get();
        const current = cart.find((l) => l.id === product.id && l.option === option);
        const before = current?.qty ?? 0;
        const next = Math.min(before + qty, product.stock - reservedElsewhere(cart, product.id, option));
        if (next <= before) return 0;
        set({ cart: current ? cart.map((l) => (l === current ? { ...l, qty: next } : l)) : [...cart, { id: product.id, option, qty: next }] });
        return next - before;
      },
      setQty(product, option, qty) {
        const { cart } = get();
        const limit = product.stock - reservedElsewhere(cart, product.id, option);
        const next = Math.max(1, Math.min(Math.floor(qty) || 1, limit));
        set({ cart: cart.map((l) => (l.id === product.id && l.option === option ? { ...l, qty: next } : l)) });
      },
      remove: (id, option) => set((s) => ({ cart: s.cart.filter((l) => l.id !== id || l.option !== option) })),
      restore: (line, index) =>
        set((s) => {
          if (s.cart.some((l) => l.id === line.id && l.option === line.option)) return s;
          const cart = [...s.cart];
          cart.splice(index, 0, line);
          return { cart };
        }),
      clear: () => set({ cart: [], coupon: null }),
      setCoupon: (coupon) => set({ coupon }),
      toggleWish(id) {
        const { wishlist, user } = get();
        const on = !wishlist.includes(id);
        set({ wishlist: on ? [id, ...wishlist] : wishlist.filter((x) => x !== id) });
        // best effort: the next session check merges anything a failed call left behind
        if (user) setFavorite({ productId: id, on }).catch(() => undefined);
      },
      toggleCompare(id) {
        const { compare } = get();
        if (!compare.includes(id) && compare.length >= 4) return false;
        set({ compare: compare.includes(id) ? compare.filter((x) => x !== id) : [...compare, id] });
        return true;
      },
      view: (id) => set((s) => (s.recent[0] === id ? s : { recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 12) })),
      signIn(user, favorites) {
        const local = get().wishlist;
        const remote = new Set(favorites);
        const missing = local.filter((id) => !remote.has(id));
        if (missing.length) mergeFavorites({ ids: missing.slice(0, 200) }).catch(() => undefined);
        set({ user, wishlist: [...local, ...favorites.filter((id) => !local.includes(id))] });
      },
      // signing out on a shared device should not leave the previous address, orders or wishlist behind
      logout: () => set({ user: null, customer: null, orders: [], wishlist: [] }),
      rememberOrder: (order, customer) => set((s) => ({ orders: [order, ...s.orders.filter((o) => o.code !== order.code)].slice(0, 50), customer })),
      removePurchased: (items) =>
        set((s) => ({
          coupon: null,
          cart: s.cart.flatMap((line) => {
            const bought = items.find((i) => i.id === line.id && i.option === line.option);
            const left = line.qty - (bought?.qty ?? 0);
            return left > 0 ? [{ ...line, qty: left }] : [];
          }),
        })),
    }),
    {
      name: STORAGE_KEY,
      version: 2,
      skipHydration: true,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ cart, coupon, wishlist, compare, recent, user, customer, orders }) => ({ cart, coupon, wishlist, compare, recent, user, customer, orders }),
    },
  ),
);

/** Asks the server who is signed in and brings the local state in line. Called on load and after sign-in. */
export async function syncSession() {
  try {
    const response = await fetch("/api/users/session", { cache: "no-store", headers: { accept: "application/json" } });
    if (!response.ok) return;
    const data = (await response.json()) as { user: SessionInfo | null; favorites: number[] };
    const state = useShop.getState();
    if (data.user) state.signIn(data.user, data.favorites);
    else if (state.user) useShop.setState({ user: null });
  } catch {
    // offline: keep what the browser remembers
  }
}

/** False on the server and until the browser's saved state has loaded. */
export function useReady() {
  return useSyncExternalStore(
    (notify) => useShop.persist.onFinishHydration(notify),
    () => useShop.persist.hasHydrated(),
    () => false,
  );
}

/** The cart priced with current server data. `ready` turns true once the saved cart and its products have loaded. */
export function useCart() {
  const hydrated = useReady();
  const cart = useShop((s) => s.cart);
  const coupon = useShop((s) => s.coupon);
  const { freeShippingFrom } = useStorefront();
  const ids = useMemo(() => [...new Set(cart.map((l) => l.id))], [cart]);
  const { byId, loaded } = useProducts(ids);
  return useMemo(() => {
    const lines = priceLines(cart, byId);
    return { ready: hydrated && loaded, lines, totals: getTotals(lines, coupon, undefined, freeShippingFrom) };
  }, [hydrated, loaded, cart, byId, coupon, freeShippingFrom]);
}
