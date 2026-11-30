"use client";
import { useState } from "react";
import { toast } from "sonner";
import { useCart, cartSubtotal } from "@/lib/cart";
import { formatCOP, shippingFor, FREE_SHIPPING_FROM } from "@/lib/format";
import ProductImage from "../ProductImage";

/** Resumen del pedido con cupón (compartido entre carrito y checkout) */
export default function Summary({ compact = false, children }: { compact?: boolean; children?: React.ReactNode }) {
  const { items, coupon, setCoupon } = useCart();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const subtotal = cartSubtotal(items);
  const discount = coupon?.discount ?? 0;
  const shipping = shippingFor(subtotal - discount);
  const total = subtotal - discount + shipping;

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    setChecking(true);
    setError("");
    const r = await fetch("/api/coupon", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, subtotal }) });
    const d = await r.json();
    setChecking(false);
    if (!r.ok) return setError(d.error);
    setCoupon({ code: d.code, discount: d.discount, label: d.label });
    setCode("");
    toast.success(`Cupón ${d.code}: ${d.label}`);
  }

  return (
    <div className="rounded-[28px] border border-line bg-night-2 p-6">
      <h2 className="display text-3xl">Resumen</h2>
      {compact && (
        <ul className="mt-5 max-h-72 space-y-4 overflow-y-auto pr-1" data-lenis-prevent>
          {items.map((i) => (
            <li key={i.key} className="flex items-center gap-3">
              <span className="relative">
                <ProductImage model={i.model} config={i.config} alt={i.name} className="size-16 rounded-xl bg-night-3" />
                <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-chalk text-[11px] font-bold text-night">{i.qty}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{i.name}</span>
                <span className="block truncate text-xs text-mute">
                  Talla {i.size}
                  {i.custom?.name ? ` · ${i.custom.name}` : ""}
                  {i.custom?.number ? ` #${i.custom.number}` : ""}
                </span>
              </span>
              <span className="text-sm tabular-nums">{formatCOP(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={apply} className="mt-6" noValidate>
        <label htmlFor="coupon" className="label">
          Cupón de descuento
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="coupon"
            className="input flex-1 uppercase"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="BIENVENIDO10"
            aria-invalid={!!error}
            aria-describedby={error ? "coupon-err" : undefined}
          />
          <button className="btn btn-ghost" disabled={!code || checking}>
            {checking ? "…" : "Aplicar"}
          </button>
        </div>
        {error && (
          <p id="coupon-err" className="field-error mt-2">
            {error}
          </p>
        )}
        {coupon && (
          <p className="mt-2 flex items-center justify-between text-sm text-gold">
            <span>
              {coupon.code} · {coupon.label}
            </span>
            <button type="button" className="link text-mute" onClick={() => setCoupon(null)}>
              Quitar
            </button>
          </p>
        )}
      </form>

      <dl className="mt-6 space-y-2 border-t border-line pt-5 text-sm">
        <div className="flex justify-between">
          <dt className="text-chalk-2">Subtotal</dt>
          <dd className="tabular-nums">{formatCOP(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between text-gold">
            <dt>Descuento</dt>
            <dd className="tabular-nums">-{formatCOP(discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-chalk-2">Envío</dt>
          <dd className="tabular-nums">{shipping === 0 ? "Gratis" : formatCOP(shipping)}</dd>
        </div>
        {shipping > 0 && <p className="text-xs text-mute">Gratis desde {formatCOP(FREE_SHIPPING_FROM)}</p>}
        <div className="flex items-baseline justify-between border-t border-line pt-4 text-base">
          <dt className="font-semibold">Total</dt>
          <dd className="display text-4xl tabular-nums">{formatCOP(total)}</dd>
        </div>
      </dl>
      {children}
    </div>
  );
}
