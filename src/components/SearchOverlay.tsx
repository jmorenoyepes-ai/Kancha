"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconClose, IconSearch } from "./icons";
import ProductImage from "./ProductImage";
import { formatCOP } from "@/lib/format";

type Hit = { slug: string; name: string; subtitle: string; price: number; model: string; config: Record<string, unknown>; colorName: string };

const SUGGEST = ["camiseta retro", "guayos", "balón", "guantes", "sintética", "running"];

export default function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 30);
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  useEffect(() => {
    if (!q.trim()) {
      setHits([]);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setHits(d.items ?? []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 160);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] bg-night/80 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Buscar"
        >
          <motion.div
            className="wrap mt-[10vh] max-w-3xl rounded-3xl border border-line bg-night-2 p-3 shadow-2xl"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-3">
              <IconSearch className="text-mute" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Busca camisetas, guayos, balones…"
                className="h-14 flex-1 bg-transparent text-lg outline-none placeholder:text-mute"
                aria-label="Buscar productos"
              />
              <button onClick={onClose} className="flex size-11 items-center justify-center rounded-full hover:bg-night-3" aria-label="Cerrar búsqueda">
                <IconClose />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto border-t border-line p-2">
              {!q && (
                <div className="flex flex-wrap gap-2 p-3">
                  {SUGGEST.map((s) => (
                    <button key={s} className="chip" onClick={() => setQ(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
              {q && !loading && hits.length === 0 && <p className="p-5 text-chalk-2">Nada con “{q}”. Prueba con otra palabra.</p>}
              <ul>
                {hits.map((h) => (
                  <li key={h.slug}>
                    <Link href={`/producto/${h.slug}`} onClick={onClose} className="flex items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-night-3">
                      <ProductImage model={h.model} config={h.config} alt={h.name} className="size-16 shrink-0 rounded-xl bg-night-3" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{h.name}</span>
                        <span className="block truncate text-sm text-mute">
                          {h.subtitle} · {h.colorName}
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">{formatCOP(h.price)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
