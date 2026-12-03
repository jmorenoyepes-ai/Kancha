"use client";
import { useState } from "react";
import { formatCOP, formatDateTime } from "@/lib/format";
import { useAdmin } from "./useAdmin";
import Btn from "../Btn";

type Drop = { id: string; name: string; tagline: string; description: string; price: number; units: number; launchAt: string; waitlist: number };

/** Fecha ISO → valor para <input type="datetime-local"> en hora local */
const toLocal = (iso: string) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function DropEditor({ drop, products }: { drop?: Drop; products: { slug: string; name: string; colorName: string }[] }) {
  const { act, pending } = useAdmin();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    name: drop?.name ?? "",
    tagline: drop?.tagline ?? "",
    description: drop?.description ?? "",
    price: String(drop?.price ?? 299900),
    units: String(drop?.units ?? 300),
    launchAt: drop ? toLocal(drop.launchAt) : toLocal(new Date(Date.now() + 7 * 86400000).toISOString()),
    productSlug: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const launched = drop && new Date(drop.launchAt) <= new Date();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const d = await act(
      {
        action: "drop.save",
        id: drop?.id,
        name: f.name,
        tagline: f.tagline,
        description: f.description,
        price: +f.price,
        units: +f.units,
        launchAt: new Date(f.launchAt).toISOString(),
        productSlug: drop ? undefined : f.productSlug,
      },
      drop ? "Drop actualizado" : "Drop creado",
    );
    if (d?.fields) setErrors(d.fields);
    else if (d?.ok) {
      setErrors({});
      setOpen(false);
    }
  }

  if (!open)
    return drop ? (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-line p-4">
        <div>
          <p className="font-semibold">
            {drop.name} <span className="font-normal text-mute">· {drop.tagline}</span>
          </p>
          <p className="text-sm text-mute">
            {launched ? "Ya salió" : `Sale el ${formatDateTime(drop.launchAt)}`} · {formatCOP(drop.price)} · {drop.units} unidades · {drop.waitlist} en lista
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-ghost !min-h-10 !px-4" onClick={() => setOpen(true)}>
            Editar
          </button>
          <button
            className="btn btn-ghost !min-h-10 !px-4 text-[#f08a84]"
            disabled={pending}
            onClick={() => confirm(`¿Eliminar el drop "${drop.name}" y su lista de espera?`) && act({ action: "drop.delete", id: drop.id }, "Drop eliminado")}
          >
            Eliminar
          </button>
        </div>
      </div>
    ) : (
      <button className="btn btn-gold mt-6" onClick={() => setOpen(true)}>
        Nuevo drop
      </button>
    );

  const input = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={`dr-${k}-${drop?.id ?? "nuevo"}`}>{label}</label>
      <input id={`dr-${k}-${drop?.id ?? "nuevo"}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={save} className="mt-4 grid gap-4 rounded-[20px] border border-gold/50 p-5 sm:grid-cols-2" noValidate>
      {input("name", "Nombre")}
      {input("tagline", "Frase corta")}
      <div className="field sm:col-span-2">
        <label htmlFor={`dr-desc-${drop?.id ?? "nuevo"}`}>Descripción</label>
        <textarea id={`dr-desc-${drop?.id ?? "nuevo"}`} className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </div>
      {input("price", "Precio (COP)", { inputMode: "numeric" })}
      {input("units", "Unidades", { inputMode: "numeric" })}
      {input("launchAt", "Fecha y hora de lanzamiento", { type: "datetime-local" })}
      {!drop && (
        <div className="field">
          <label htmlFor="dr-product">Basado en el producto (modelo 3D)</label>
          <select id="dr-product" className="input" value={f.productSlug} onChange={(e) => setF({ ...f, productSlug: e.target.value })} aria-invalid={!!errors.productSlug}>
            <option value="">Elige…</option>
            {products.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name} · {p.colorName}
              </option>
            ))}
          </select>
          {errors.productSlug && <p className="field-error">{errors.productSlug}</p>}
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Btn className="btn btn-primary" pending={pending} pendingLabel="Guardando drop…">
          {drop ? "Guardar cambios" : "Crear drop"}
        </Btn>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
