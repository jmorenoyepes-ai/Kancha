import Link from "next/link";
import ProductImage from "./ProductImage";
import { formatCOP } from "@/lib/format";

export type CardProduct = {
  slug: string;
  name: string;
  subtitle: string;
  price: number;
  compareAt: number | null;
  model: string;
  config: unknown;
  colorName: string;
  colorHex: string;
  isNew: boolean;
  line: string;
  soldOut?: boolean;
  colors?: { slug: string; hex: string }[];
};

export default function ProductCard({ p, priority = false }: { p: CardProduct; priority?: boolean }) {
  const off = p.compareAt ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  return (
    <Link href={`/producto/${p.slug}`} className="card-lift group block min-w-0">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] bg-[radial-gradient(80%_70%_at_50%_45%,#183324_0%,#0c1912_75%)]">
        <ProductImage
          model={p.model}
          config={p.config as Record<string, unknown>}
          alt={`${p.name}, ${p.colorName}`}
          eager={priority}
          className="absolute inset-[8%] transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-[1.04]"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          {p.isNew && <span className="rounded-full bg-chalk px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-night">Nuevo</span>}
          {off > 0 && <span className="rounded-full bg-burgundy-2 px-2.5 py-1 text-[11px] font-bold text-chalk">-{off}%</span>}
          {p.soldOut && <span className="rounded-full bg-night/80 px-2.5 py-1 text-[11px] font-bold text-chalk-2">Agotado</span>}
        </div>
        <span className="absolute bottom-3 right-3 rounded-full bg-night/70 px-2.5 py-1 text-[11px] font-semibold text-chalk-2 backdrop-blur">{p.line}</span>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="truncate font-semibold">{p.name}</h3>
          <p className="truncate text-sm text-mute">
            {p.subtitle} · {p.colorName}
          </p>
          {p.colors && p.colors.length > 1 && (
            <div className="mt-2 flex gap-1" aria-label={`${p.colors.length} colores`}>
              {p.colors.map((c) => (
                <span key={c.slug} className="size-3 rounded-full ring-1 ring-white/20" style={{ background: c.hex }} />
              ))}
            </div>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">{formatCOP(p.price)}</p>
          {p.compareAt && <p className="text-sm text-mute line-through tabular-nums">{formatCOP(p.compareAt)}</p>}
        </div>
      </div>
    </Link>
  );
}
