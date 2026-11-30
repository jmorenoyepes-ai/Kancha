"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartCustom = { name?: string; number?: string; design?: Record<string, unknown> };

export type CartItem = {
  key: string;
  productId: string;
  slug: string;
  name: string;
  model: string;
  config: Record<string, unknown>;
  color: string;
  size: string;
  price: number;
  qty: number;
  custom?: CartCustom;
};

type CartState = {
  items: CartItem[];
  open: boolean;
  coupon: { code: string; discount: number; label: string } | null;
  add: (item: Omit<CartItem, "key" | "qty">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  setCoupon: (c: CartState["coupon"]) => void;
};

const keyOf = (i: Omit<CartItem, "key" | "qty">) =>
  [i.productId, i.size, i.custom?.name ?? "", i.custom?.number ?? "", JSON.stringify(i.custom?.design ?? {})].join("|");

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      open: false,
      coupon: null,
      add: (item, qty = 1) =>
        set((s) => {
          const key = keyOf(item);
          const existing = s.items.find((i) => i.key === key);
          const items = existing
            ? s.items.map((i) => (i.key === key ? { ...i, qty: Math.min(10, i.qty + qty) } : i))
            : [...s.items, { ...item, key, qty }];
          return { items, open: true, coupon: null };
        }),
      setQty: (key, qty) =>
        set((s) => ({
          items: s.items.map((i) => (i.key === key ? { ...i, qty: Math.max(1, Math.min(10, qty)) } : i)),
          coupon: null,
        })),
      remove: (key) => set((s) => ({ items: s.items.filter((i) => i.key !== key), coupon: null })),
      clear: () => set({ items: [], coupon: null }),
      setOpen: (open) => set({ open }),
      setCoupon: (coupon) => set({ coupon }),
    }),
    { name: "kancha-cart", partialize: (s) => ({ items: s.items, coupon: s.coupon }) },
  ),
);

export const cartSubtotal = (items: CartItem[]) => items.reduce((a, i) => a + i.price * i.qty, 0);
export const cartCount = (items: CartItem[]) => items.reduce((a, i) => a + i.qty, 0);
