"use client";
import Link from "next/link";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useCart, cartSubtotal } from "@/lib/cart";
import { formatCOP, FREE_SHIPPING_FROM } from "@/lib/format";
import { IconClose, IconMinus, IconPlus, IconTrash, IconTruck } from "./icons";
import ProductImage from "./ProductImage";
import { lenis } from "./Providers";

export default function CartDrawer() {
  const { items, open, setOpen, setQty, remove } = useCart();
  const subtotal = cartSubtotal(items);
  const missing = Math.max(0, FREE_SHIPPING_FROM - subtotal);
  const progress = Math.min(1, subtotal / FREE_SHIPPING_FROM);

  useEffect(() => {
    if (open) lenis?.stop();
    else lenis?.start();
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[75] bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Carrito"
            className="fixed inset-y-0 right-0 z-[76] flex w-full max-w-[440px] flex-col border-l border-line bg-night-2"
            initial={{ transform: "translateX(100%)" }}
            animate={{ transform: "translateX(0%)" }}
            exit={{ transform: "translateX(100%)", transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } }}
            transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
            data-lenis-prevent
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="display text-3xl">Tu carrito</h2>
              <button onClick={() => setOpen(false)} className="flex size-11 items-center justify-center rounded-full hover:bg-night-3" aria-label="Cerrar carrito">
                <IconClose />
              </button>
            </div>

            {items.length > 0 && (
              <div className="border-b border-line px-6 py-4">
                <p className="flex items-center gap-2 text-sm text-chalk-2">
                  <IconTruck size={18} className="text-gold" />
                  {missing > 0 ? (
                    <>
                      Te faltan <strong className="text-chalk">{formatCOP(missing)}</strong> para el envío gratis
                    </>
                  ) : (
                    <strong className="text-chalk">Tu envío es gratis</strong>
                  )}
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-night-3">
                  <motion.div
                    className="h-full origin-left rounded-full bg-gold"
                    initial={false}
                    animate={{ transform: `scaleX(${progress})` }}
                    transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-6">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <p className="display text-4xl">Banca vacía</p>
                  <p className="mt-2 max-w-60 text-chalk-2">Todavía no hay nada en tu carrito.</p>
                  <Link href="/tienda" onClick={() => setOpen(false)} className="btn btn-primary mt-6">
                    Ir a la tienda
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  <AnimatePresence initial={false}>
                    {items.map((i) => (
                      <motion.li
                        key={i.key}
                        layout
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20, transition: { duration: 0.15 } }}
                        className="flex gap-4 py-5"
                      >
                        <ProductImage model={i.model} config={i.config} alt={i.name} className="size-24 shrink-0 rounded-2xl bg-night-3" />
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-3">
                            <Link href={`/producto/${i.slug}`} onClick={() => setOpen(false)} className="font-semibold leading-tight hover:underline">
                              {i.name}
                            </Link>
                            <span className="shrink-0 font-semibold tabular-nums">{formatCOP(i.price * i.qty)}</span>
                          </div>
                          <p className="mt-1 text-sm text-mute">
                            {i.color} · Talla {i.size}
                          </p>
                          {i.custom && (i.custom.name || i.custom.number) && (
                            <p className="mt-1 text-sm text-gold">
                              {i.custom.name} {i.custom.number && `#${i.custom.number}`}
                            </p>
                          )}
                          <div className="mt-3 flex items-center justify-between">
                            <div className="flex items-center rounded-full border border-line">
                              <button
                                className="flex size-9 items-center justify-center rounded-full active:scale-90 disabled:opacity-30"
                                onClick={() => setQty(i.key, i.qty - 1)}
                                disabled={i.qty <= 1}
                                aria-label="Quitar una unidad"
                              >
                                <IconMinus size={16} />
                              </button>
                              <span className="w-7 text-center tabular-nums" aria-live="polite">
                                {i.qty}
                              </span>
                              <button
                                className="flex size-9 items-center justify-center rounded-full active:scale-90 disabled:opacity-30"
                                onClick={() => setQty(i.key, i.qty + 1)}
                                disabled={i.qty >= 10}
                                aria-label="Agregar una unidad"
                              >
                                <IconPlus size={16} />
                              </button>
                            </div>
                            <button onClick={() => remove(i.key)} className="flex size-9 items-center justify-center rounded-full text-mute hover:text-chalk" aria-label={`Quitar ${i.name}`}>
                              <IconTrash size={18} />
                            </button>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-line px-6 py-5">
                <div className="flex justify-between text-lg">
                  <span>Subtotal</span>
                  <span className="font-bold tabular-nums">{formatCOP(subtotal)}</span>
                </div>
                <p className="mt-1 text-sm text-mute">Envío y cupones se calculan en el pago.</p>
                <Link href="/checkout" onClick={() => setOpen(false)} className="btn btn-gold mt-4 w-full">
                  Ir a pagar
                </Link>
                <Link href="/carrito" onClick={() => setOpen(false)} className="btn btn-ghost mt-2 w-full">
                  Ver carrito
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
