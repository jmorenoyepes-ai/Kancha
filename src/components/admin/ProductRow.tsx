"use client";
import Link from "next/link";
import { useState } from "react";
import { formatCOP } from "@/lib/format";
import ProductImage from "../ProductImage";
import { useAdmin } from "./useAdmin";
import Btn from "../Btn";

type P = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  colorName: string;
  category: string;
  price: number;
  compareAt: number | null;
  active: boolean;
  featured: boolean;
  model: string;
  config: Record<string, unknown>;
  sold: number;
  variants: { id: string; size: string; stock: number }[];
};

export default function ProductRow({ p }: { p: P }) {
  const { act, pending } = useAdmin();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(String(p.price));
  const [compare, setCompare] = useState(p.compareAt ? String(p.compareAt) : "");
  const [stock, setStock] = useState<Record<string, string>>(Object.fromEntries(p.variants.map((v) => [v.id, String(v.stock)])));
  const [info, setInfo] = useState({ name: p.name, subtitle: p.subtitle, description: p.description, colorName: p.colorName });
  const [newSize, setNewSize] = useState({ size: "", stock: "0" });
  const totalStock = p.variants.reduce((a, v) => a + v.stock, 0);
  const sizeExists = p.variants.some((v) => v.size.toLowerCase() === newSize.size.trim().toLowerCase());

  return (
    <div className={`rounded-[18px] border border-line ${p.active ? "" : "opacity-60"}`}>
      <div className="flex items-center gap-4 p-3">
        <ProductImage model={p.model} config={p.config} alt={p.name} className="size-14 shrink-0 rounded-xl bg-night-2" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {p.name} <span className="font-normal text-mute">· {p.colorName}</span>
          </p>
          <p className="text-xs text-mute">
            {p.category} · {p.sold} vendidos · stock {totalStock}
            {!p.active && " · inactivo"}
            {p.featured && " · destacado"}
          </p>
        </div>
        <p className="hidden tabular-nums sm:block">{formatCOP(p.price)}</p>
        <button className="btn btn-ghost !min-h-10 !px-4" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? "Cerrar" : "Editar"}
        </button>
      </div>
      {open && (
        <div className="grid gap-6 border-t border-line p-5 lg:grid-cols-[1fr_1.4fr]">
          <div className="space-y-4">
            <div className="field">
              <label htmlFor={`nm-${p.id}`}>Nombre</label>
              <input id={`nm-${p.id}`} className="input" value={info.name} maxLength={80} onChange={(e) => setInfo({ ...info, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label htmlFor={`sb-${p.id}`}>Subtítulo</label>
                <input id={`sb-${p.id}`} className="input" value={info.subtitle} maxLength={80} onChange={(e) => setInfo({ ...info, subtitle: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`cn-${p.id}`}>Color (nombre)</label>
                <input id={`cn-${p.id}`} className="input" value={info.colorName} maxLength={40} onChange={(e) => setInfo({ ...info, colorName: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label htmlFor={`ds-${p.id}`}>Descripción</label>
              <textarea id={`ds-${p.id}`} className="input min-h-24" value={info.description} maxLength={2000} onChange={(e) => setInfo({ ...info, description: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label htmlFor={`pr-${p.id}`}>Precio (COP)</label>
                <input id={`pr-${p.id}`} className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} />
              </div>
              <div className="field">
                <label htmlFor={`ca-${p.id}`}>Precio antes (oferta)</label>
                <input id={`ca-${p.id}`} className="input" inputMode="numeric" value={compare} onChange={(e) => setCompare(e.target.value.replace(/\D/g, ""))} placeholder="Vacío = sin oferta" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="chip" data-on={p.active} onClick={() => act({ action: "product.update", id: p.id, active: !p.active }, p.active ? "Producto deshabilitado: ya no se ve ni se puede comprar" : "Producto habilitado en la tienda")}>
                {p.active ? "Habilitado · clic para deshabilitar" : "Deshabilitado · clic para habilitar"}
              </button>
              <button className="chip" data-on={p.featured} onClick={() => act({ action: "product.update", id: p.id, featured: !p.featured }, "Actualizado")}>
                {p.featured ? "Destacado" : "No destacado"}
              </button>
              <Link href={`/producto/${p.slug}`} className="chip" target="_blank">
                Ver en tienda ↗
              </Link>
            </div>
          </div>
          <div>
            <p className="label">Stock por talla</p>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {p.variants.map((v) => (
                <label key={v.id} className="rounded-xl border border-line p-2 text-center text-xs">
                  <span className="block text-mute">Talla {v.size}</span>
                  <input
                    className="mt-1 w-full bg-transparent text-center text-lg font-semibold tabular-nums outline-none"
                    inputMode="numeric"
                    value={stock[v.id]}
                    onChange={(e) => setStock((s) => ({ ...s, [v.id]: e.target.value.replace(/\D/g, "") }))}
                    aria-label={`Stock talla ${v.size}`}
                  />
                </label>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="field !mt-0">
                <label htmlFor={`ns-${p.id}`}>Nueva talla</label>
                <input id={`ns-${p.id}`} className="input !w-28" value={newSize.size} maxLength={10} placeholder="Ej. 44" onChange={(e) => setNewSize({ ...newSize, size: e.target.value })} />
              </div>
              <div className="field !mt-0">
                <label htmlFor={`nq-${p.id}`}>Stock</label>
                <input id={`nq-${p.id}`} className="input !w-24" inputMode="numeric" value={newSize.stock} onChange={(e) => setNewSize({ ...newSize, stock: e.target.value.replace(/D/g, "") })} />
              </div>
              <Btn
                className="btn btn-ghost"
                pending={pending}
                disabled={!newSize.size.trim() || sizeExists}
                onClick={async () => {
                  const d = await act({ action: "product.update", id: p.id, addSizes: [{ size: newSize.size.trim().toUpperCase(), stock: +newSize.stock || 0 }] }, "Talla agregada");
                  if (!d?.error) setNewSize({ size: "", stock: "0" });
                }}
              >
                Agregar talla
              </Btn>
              {sizeExists && <p className="w-full text-xs text-[#e07a86]">Esa talla ya existe.</p>}
            </div>
            <Btn
              className="btn btn-primary mt-4"
              pending={pending}
              pendingLabel="Guardando producto…"
              onClick={() =>
                act(
                  {
                    action: "product.update",
                    id: p.id,
                    ...info,
                    price: +price,
                    compareAt: compare ? +compare : null,
                    stock: Object.fromEntries(Object.entries(stock).map(([k, v]) => [k, +v || 0])),
                  },
                  "Producto guardado",
                )
              }
            >
              Guardar cambios
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
