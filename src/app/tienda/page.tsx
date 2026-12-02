import type { Metadata } from "next";
import { Suspense } from "react";
import type { Prisma } from "@prisma/client";
import ProductCard from "@/components/ProductCard";
import ShopFilters from "@/components/shop/ShopFilters";
import { cards } from "@/lib/products";
import { prisma } from "@/lib/prisma";
import { CATEGORIES, SPORTS } from "@/data/catalog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tienda", description: "Camisetas, guayos, balones, guantes y más, con envío a toda Colombia." };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Tienda({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const categoria = one(sp.categoria);
  const deporte = one(sp.deporte);
  const linea = one(sp.linea);
  const talla = one(sp.talla);
  const q = one(sp.q).trim();
  const orden = one(sp.orden) || "destacados";
  const min = parseInt(one(sp.min)) || 0;
  const max = parseInt(one(sp.max)) || 0;
  const oferta = one(sp.oferta) === "1";

  const where: Prisma.ProductWhereInput = { active: true };
  if (categoria) where.category = categoria;
  if (deporte) where.sport = deporte;
  if (linea) where.line = linea;
  if (talla) where.variants = { some: { size: talla, stock: { gt: 0 } } };
  if (min || max) where.price = { ...(min ? { gte: min } : {}), ...(max ? { lte: max } : {}) };
  if (oferta) where.compareAt = { not: null };
  if (q)
    where.AND = q.split(/\s+/).map((w) => ({
      OR: [
        { name: { contains: w, mode: "insensitive" as const } },
        { subtitle: { contains: w, mode: "insensitive" as const } },
        { tags: { has: w.toLowerCase() } },
        { colorName: { contains: w, mode: "insensitive" as const } },
      ],
    }));

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    orden === "precio-asc"
      ? [{ price: "asc" }]
      : orden === "precio-desc"
        ? [{ price: "desc" }]
        : orden === "nuevos"
          ? [{ isNew: "desc" }, { createdAt: "desc" }]
          : [{ featured: "desc" }, { createdAt: "asc" }];

  const [list, sizeRows] = await Promise.all([
    cards({ where, orderBy }),
    prisma.variant.findMany({ where: { stock: { gt: 0 }, product: { active: true } }, distinct: ["size"], select: { size: true } }),
  ]);
  // tallas reales con stock, en orden lógico: ropa, números, únicas
  const ORDER = ["XS", "S", "M", "L", "XL", "XXL", "S/M", "L/XL"];
  const sizes = sizeRows
    .map((r) => r.size)
    .sort((a, b) => {
      const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      const na = parseFloat(a), nb = parseFloat(b);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return isNaN(na) ? 1 : -1;
    });
  const title = CATEGORIES.find((c) => c.id === categoria)?.label ?? SPORTS.find((s) => s.id === deporte)?.label ?? (q ? `“${q}”` : "Toda la tienda");

  return (
    <div className="wrap pt-[calc(var(--nav-h)+48px)]">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-8">
        <div>
          <p className="eyebrow">Tienda KANCHA</p>
          <h1 className="display mt-3 text-[clamp(2.4rem,7vw,6rem)]">{title}</h1>
        </div>
        <p className="text-chalk-2">
          {list.length} {list.length === 1 ? "producto" : "productos"}
        </p>
      </header>
      <div className="mt-8 grid gap-10 lg:grid-cols-[260px_1fr]">
        <Suspense fallback={<div />}>
          <ShopFilters sizes={sizes} />
        </Suspense>
        <div>
          {list.length === 0 ? (
            <div className="rounded-3xl border border-line p-12 text-center">
              <p className="display text-4xl">Fuera de lugar</p>
              <p className="mt-2 text-chalk-2">Ningún producto cumple con esos filtros. Quita alguno para ver más.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3">
              {list.map((p, i) => (
                <ProductCard key={p.slug} p={p} priority={i < 6} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
