"use client";
import { useMemo, useState } from "react";
import { CATEGORIES, LINES } from "@/data/catalog";
import ProductImage from "../ProductImage";
import { useAdmin } from "./useAdmin";
import Btn from "../Btn";

const MODELS = [
  { id: "jersey", label: "Camiseta", sizes: ["S", "M", "L", "XL", "XXL"] },
  { id: "boot", label: "Guayo", sizes: ["38", "39", "40", "41", "42", "43"] },
  { id: "sneaker", label: "Tenis", sizes: ["38", "39", "40", "41", "42", "43"] },
  { id: "ball", label: "Balón", sizes: ["4", "5"] },
  { id: "glove", label: "Guantes", sizes: ["8", "9", "10"] },
  { id: "sock", label: "Medias", sizes: ["S/M", "L/XL"] },
  { id: "shorts", label: "Short", sizes: ["S", "M", "L", "XL"] },
  { id: "bag", label: "Maletín", sizes: ["Única"] },
  { id: "bottle", label: "Termo", sizes: ["Única"] },
];

function buildConfig(model: string, a: string, b: string, c: string): Record<string, unknown> {
  switch (model) {
    case "jersey": return { base: a, secondary: b, accent: c, pattern: "stripes", collar: "v" };
    case "boot": return { kind: "boot", upper: a, sole: b, accent: c, laces: b, stripe: "triple" };
    case "sneaker": return { kind: "sneaker", upper: a, sole: b, accent: c, laces: b, stripe: "wave" };
    case "ball": return { kind: "soccer", primary: a, secondary: b, seam: c };
    case "glove": return { palm: b, back: a, accent: c };
    case "sock": return { base: a, stripe: b };
    case "shorts": return { base: a, stripe: b };
    case "bag": return { body: a, accent: b };
    default: return { body: a, cap: b };
  }
}

export default function NewProduct() {
  const { act, pending } = useAdmin();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", subtitle: "", description: "", category: "camisetas", line: "Origen", price: "199900", model: "jersey", colorName: "", a: "#1d6b3c", b: "#f2e8d5", c: "#e3b04b", stock: "10" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const config = useMemo(() => buildConfig(f.model, f.a, f.b, f.c), [f.model, f.a, f.b, f.c]);
  const sport = CATEGORIES.find((c) => c.id === f.category)?.sport ?? "futbol";

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const d = await act(
      {
        action: "product.create",
        name: f.name,
        subtitle: f.subtitle,
        description: f.description,
        category: f.category,
        sport,
        line: f.line,
        price: +f.price,
        model: f.model,
        config,
        colorName: f.colorName,
        colorHex: f.a,
        sizes: MODELS.find((m) => m.id === f.model)!.sizes,
        stock: +f.stock || 0,
      },
      "Producto creado",
    );
    if (d?.fields) setErrors(d.fields);
    else if (d?.ok) {
      setOpen(false);
      setErrors({});
    }
  }

  if (!open)
    return (
      <button className="btn btn-gold mt-6" onClick={() => setOpen(true)}>
        Nuevo producto
      </button>
    );

  const input = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={`np-${k}`}>{label}</label>
      <input id={`np-${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={create} className="mt-6 grid gap-6 rounded-[24px] border border-gold/50 p-6 lg:grid-cols-[1fr_280px]" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("name", "Nombre")}
        {input("subtitle", "Subtítulo")}
        <div className="field sm:col-span-2">
          <label htmlFor="np-desc">Descripción</label>
          <textarea id="np-desc" className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-invalid={!!errors.description} />
          {errors.description && <p className="field-error">{errors.description}</p>}
        </div>
        <div className="field">
          <label htmlFor="np-model">Tipo (modelo 3D)</label>
          <select id="np-model" className="input" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })}>
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="np-cat">Categoría</label>
          <select id="np-cat" className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="np-line">Línea</label>
          <select id="np-line" className="input" value={f.line} onChange={(e) => setF({ ...f, line: e.target.value })}>
            {LINES.map((l) => (
              <option key={l.id}>{l.id}</option>
            ))}
          </select>
        </div>
        {input("price", "Precio (COP)", { inputMode: "numeric" })}
        {input("colorName", "Nombre del color")}
        {input("stock", "Stock inicial por talla", { inputMode: "numeric" })}
        <div className="flex gap-4 sm:col-span-2">
          {(
            [
              ["a", "Principal"],
              ["b", "Secundario"],
              ["c", "Detalles"],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="color" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="size-11 cursor-pointer rounded-lg border border-line bg-transparent" />
              {l}
            </label>
          ))}
        </div>
      </div>
      <div>
        <ProductImage model={f.model} config={config} alt="Vista previa" eager className="aspect-square rounded-2xl bg-night-2" />
        <div className="mt-4 flex gap-2">
          <Btn className="btn btn-primary flex-1" pending={pending} pendingLabel="Creando producto…">
            Crear
          </Btn>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
            Cancelar
          </button>
        </div>
      </div>
    </form>
  );
}
