"use client";
import { useEffect, useState } from "react";
import type { CartItem } from "./cart";

export type StockInfo = { active: boolean; stock: number };
const keyOf = (productId: string, size: string) => `${productId}|${size}`;

/** Consulta el stock real de lo que hay en el carrito y dice qué líneas tienen problema. */
export function useStock(items: CartItem[]) {
  const [stock, setStock] = useState<Record<string, StockInfo> | null>(null);
  const sig = items.map((i) => keyOf(i.productId, i.size)).sort().join(",");
  useEffect(() => {
    if (!sig) return;
    let alive = true;
    const list = sig.split(",").map((k) => {
      const [productId, size] = k.split("|");
      return { productId, size };
    });
    fetch("/api/v1/cart/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: list }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { items: (StockInfo & { productId: string; size: string })[] } | null) => {
        if (alive && d) setStock(Object.fromEntries(d.items.map((x) => [keyOf(x.productId, x.size), { active: x.active, stock: x.stock }])));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [sig]);

  // varias líneas pueden ser la misma talla (p. ej. camisetas con nombres distintos): comparten el stock
  const used: Record<string, number> = {};
  for (const i of items) used[keyOf(i.productId, i.size)] = (used[keyOf(i.productId, i.size)] ?? 0) + i.qty;

  function problem(i: CartItem): string | null {
    const s = stock?.[keyOf(i.productId, i.size)];
    if (!s) return null;
    if (!s.active) return "Este producto ya no está disponible. Quítalo para seguir.";
    if (s.stock === 0) return `Se agotó la talla ${i.size}. Quítalo para seguir.`;
    if (used[keyOf(i.productId, i.size)] > s.stock) return `Solo quedan ${s.stock} en talla ${i.size}.`;
    return null;
  }
  /** cuántas unidades más se pueden sumar a esta línea */
  function maxFor(i: CartItem) {
    const s = stock?.[keyOf(i.productId, i.size)];
    if (!s) return 10;
    return Math.min(10, i.qty + Math.max(0, s.stock - used[keyOf(i.productId, i.size)]));
  }
  const blocked = items.some((i) => problem(i) !== null);
  return { problem, maxFor, blocked, loaded: stock !== null };
}
