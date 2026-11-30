"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CATEGORIES, LINES, SPORTS } from "@/data/catalog";
import { IconClose } from "../icons";
import { lenis } from "../Providers";

const SIZES = ["S", "M", "L", "XL", "38", "39", "40", "41", "42", "8", "9", "10", "5"];
const PRICES = [
  { label: "Hasta $100.000", min: 0, max: 100000 },
  { label: "$100.000 a $250.000", min: 100000, max: 250000 },
  { label: "$250.000 a $450.000", min: 250000, max: 450000 },
  { label: "Más de $450.000", min: 450000, max: 0 },
];
const ORDERS = [
  { id: "destacados", label: "Destacados" },
  { id: "nuevos", label: "Lo más nuevo" },
  { id: "precio-asc", label: "Menor precio" },
  { id: "precio-desc", label: "Mayor precio" },
];

export default function ShopFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(sp.get("q") ?? "");

  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "" || next.get(k) === v) next.delete(k);
      else next.set(k, v);
    }
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") !== q) set({ q: q || null });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    if (open) lenis?.stop();
    else lenis?.start();
  }, [open]);

  const active = ["categoria", "deporte", "linea", "talla", "min", "oferta", "q"].filter((k) => sp.get(k)).length + (sp.get("max") && !sp.get("min") ? 1 : 0);

  const panel = (
    <div className={`space-y-8 transition-opacity ${pending ? "opacity-60" : ""}`}>
      <div>
        <label htmlFor="shop-q" className="label">
          Buscar
        </label>
        <input id="shop-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej: retro, crema, sintética" className="input mt-2" />
      </div>
      <Group title="Ordenar">
        <select className="input" value={sp.get("orden") ?? "destacados"} onChange={(e) => set({ orden: e.target.value === "destacados" ? null : e.target.value })} aria-label="Ordenar por">
          {ORDERS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </Group>
      <Group title="Categoría">
        {CATEGORIES.filter((c) => c.sport === "futbol").map((c) => (
          <Chip key={c.id} on={sp.get("categoria") === c.id} onClick={() => set({ categoria: c.id, deporte: null })}>
            {c.label}
          </Chip>
        ))}
      </Group>
      <Group title="Deporte">
        {SPORTS.map((s) => (
          <Chip key={s.id} on={sp.get("deporte") === s.id} onClick={() => set({ deporte: s.id, categoria: null })}>
            {s.label}
          </Chip>
        ))}
      </Group>
      <Group title="Línea">
        {LINES.map((l) => (
          <Chip key={l.id} on={sp.get("linea") === l.id} onClick={() => set({ linea: l.id })} title={l.note}>
            {l.id}
          </Chip>
        ))}
      </Group>
      <Group title="Talla disponible">
        {SIZES.map((s) => (
          <Chip key={s} on={sp.get("talla") === s} onClick={() => set({ talla: s })}>
            {s}
          </Chip>
        ))}
      </Group>
      <Group title="Precio">
        {PRICES.map((p) => {
          const on = (sp.get("min") ?? "0") === String(p.min) && (sp.get("max") ?? "0") === String(p.max);
          return (
            <Chip key={p.label} on={on} onClick={() => (on ? set({ min: null, max: null }) : set({ min: p.min ? String(p.min) : null, max: p.max ? String(p.max) : null }))}>
              {p.label}
            </Chip>
          );
        })}
        <Chip on={sp.get("oferta") === "1"} onClick={() => set({ oferta: "1" })}>
          En oferta
        </Chip>
      </Group>
      {active > 0 && (
        <button className="link text-sm font-semibold text-gold" onClick={() => start(() => router.replace(pathname, { scroll: false }))}>
          Quitar todos los filtros
        </button>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block">
        <div className="sticky top-[calc(var(--nav-h)+24px)] max-h-[calc(100svh-var(--nav-h)-48px)] overflow-y-auto pb-8 pr-2 no-scrollbar" data-lenis-prevent>
          {panel}
        </div>
      </aside>
      <div className="lg:hidden">
        <button className="btn btn-ghost w-full" onClick={() => setOpen(true)}>
          Filtrar y ordenar {active > 0 && <span className="rounded-full bg-gold px-2 text-night">{active}</span>}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-[75] bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Filtros"
              className="fixed inset-x-0 bottom-0 z-[76] max-h-[85svh] overflow-y-auto rounded-t-[28px] border-t border-line bg-night-2 px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 lg:hidden"
              initial={{ transform: "translateY(100%)" }}
              animate={{ transform: "translateY(0%)" }}
              exit={{ transform: "translateY(100%)", transition: { duration: 0.25, ease: [0.32, 0.72, 0, 1] } }}
              transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
              data-lenis-prevent
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
              <div className="mb-5 flex items-center justify-between">
                <h2 className="display text-3xl">Filtros</h2>
                <button className="flex size-11 items-center justify-center" onClick={() => setOpen(false)} aria-label="Cerrar filtros">
                  <IconClose />
                </button>
              </div>
              {panel}
              <button className="btn btn-primary mt-8 w-full" onClick={() => setOpen(false)}>
                Ver resultados
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="label mb-3">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Chip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button type="button" className="chip" data-on={on} aria-pressed={on} onClick={onClick} title={title}>
      {children}
    </button>
  );
}
