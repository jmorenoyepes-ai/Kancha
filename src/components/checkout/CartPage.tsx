"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { useStock } from "@/lib/useStock";
import { formatCOP } from "@/lib/format";
import ProductImage from "../ProductImage";
import Summary from "./Summary";
import { IconMinus, IconPlus, IconTrash } from "../icons";

export default function CartPage() {
  const { items, setQty, remove } = useCart();
  const { problem, maxFor, blocked } = useStock(items);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="min-h-svh" />;

  return (
    <div className="wrap pt-[calc(var(--nav-h)+48px)]">
      <h1 className="display text-[clamp(2.4rem,7vw,6rem)]">Tu carrito</h1>
      {items.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-line p-12 text-center">
          <p className="display text-4xl">Banca vacía</p>
          <p className="mt-2 text-chalk-2">Agrega algo de la tienda y vuelve aquí para pagar.</p>
          <Link href="/tienda" className="btn btn-primary mt-6">
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
          <ul className="divide-y divide-line border-y border-line">
            {items.map((i) => (
              <li key={i.key} className="flex gap-5 py-6">
                <Link href={`/producto/${i.slug}`} className="shrink-0">
                  <ProductImage model={i.model} config={i.config} alt={i.name} className="size-28 rounded-2xl bg-night-2 sm:size-36" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex justify-between gap-4">
                    <div className="min-w-0">
                      <Link href={`/producto/${i.slug}`} className="font-semibold hover:underline">
                        {i.name}
                      </Link>
                      <p className="mt-1 text-sm text-mute">
                        {i.color} · Talla {i.size}
                      </p>
                      {i.custom && (i.custom.name || i.custom.number) && (
                        <p className="mt-1 text-sm text-gold">
                          Personalizada: {i.custom.name} {i.custom.number && `#${i.custom.number}`}
                        </p>
                      )}
                    </div>
                    <p className="shrink-0 font-semibold tabular-nums">{formatCOP(i.price * i.qty)}</p>
                  </div>
                  {problem(i) && (
                    <p role="alert" className="mt-2 text-sm font-semibold text-[#e07a86]">
                      {problem(i)}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between pt-4">
                    <div className="flex items-center rounded-full border border-line">
                      <button className="flex size-11 items-center justify-center rounded-full active:scale-90 disabled:opacity-30" onClick={() => setQty(i.key, i.qty - 1)} disabled={i.qty <= 1} aria-label="Quitar una unidad">
                        <IconMinus size={16} />
                      </button>
                      <span className="w-8 text-center tabular-nums">{i.qty}</span>
                      <button className="flex size-11 items-center justify-center rounded-full active:scale-90 disabled:opacity-30" onClick={() => setQty(i.key, i.qty + 1)} disabled={i.qty >= maxFor(i)} aria-label="Agregar una unidad">
                        <IconPlus size={16} />
                      </button>
                    </div>
                    <button onClick={() => remove(i.key)} className="flex min-h-11 items-center gap-2 text-sm text-mute hover:text-chalk">
                      <IconTrash size={16} /> Quitar
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="lg:sticky lg:top-[calc(var(--nav-h)+24px)] lg:self-start">
            <Summary>
              {blocked ? (
                <p className="mt-6 rounded-2xl border border-line p-4 text-sm text-chalk-2">Revisa los productos marcados en rojo para poder pagar.</p>
              ) : (
                <Link href="/checkout" className="btn btn-gold mt-6 w-full">
                  Ir a pagar
                </Link>
              )}
              <Link href="/tienda" className="btn btn-ghost mt-2 w-full">
                Seguir comprando
              </Link>
            </Summary>
          </div>
        </div>
      )}
    </div>
  );
}
