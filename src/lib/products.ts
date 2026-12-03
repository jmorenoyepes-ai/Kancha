import "server-only";
import type { Product, Variant } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";
import type { CardProduct } from "@/components/ProductCard";

type WithVariants = Product & { variants: Variant[] };

export async function groupColors(products: Product[]) {
  const groups = [...new Set(products.map((p) => p.group).filter(Boolean))] as string[];
  if (!groups.length) return new Map<string, { slug: string; hex: string }[]>();
  const siblings = await prisma.product.findMany({
    where: { group: { in: groups }, active: true },
    select: { slug: true, colorHex: true, group: true },
    orderBy: { createdAt: "asc" },
  });
  const map = new Map<string, { slug: string; hex: string }[]>();
  for (const s of siblings) {
    const arr = map.get(s.group!) ?? [];
    arr.push({ slug: s.slug, hex: s.colorHex });
    map.set(s.group!, arr);
  }
  return map;
}

export function toCard(p: WithVariants, colors?: Map<string, { slug: string; hex: string }[]>): CardProduct {
  return {
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    price: p.price,
    compareAt: p.compareAt,
    model: p.model,
    config: p.config,
    colorName: p.colorName,
    colorHex: p.colorHex,
    isNew: p.isNew,
    line: p.line,
    soldOut: p.variants.every((v) => v.stock === 0),
    colors: p.group ? colors?.get(p.group) : undefined,
  };
}

export async function cards(where: Parameters<typeof prisma.product.findMany>[0]) {
  const list = (await prisma.product.findMany({ ...where, include: { variants: true } })) as WithVariants[];
  const colors = await groupColors(list);
  return list.map((p) => toCard(p, colors));
}

/** Etiqueta del catálogo en caché: se invalida al editar productos, crear drops o vender (cambia el stock). */
export const CATALOG_TAG = "catalogo";

/**
 * Tarjetas de producto con caché compartida entre visitas. Antes cada clic esperaba 2 a 4 consultas
 * seguidas a la base; ahora la tienda y el inicio salen de la caché y se refrescan al cambiar el catálogo.
 */
export const cachedCards = unstable_cache(cards, ["cards-v1"], { tags: [CATALOG_TAG], revalidate: 600 });

/** Tallas con stock, para los filtros de la tienda. */
export const cachedSizes = unstable_cache(
  async () => (await prisma.variant.findMany({ where: { stock: { gt: 0 }, product: { active: true } }, distinct: ["size"], select: { size: true } })).map((r) => r.size),
  ["sizes-v1"],
  { tags: [CATALOG_TAG], revalidate: 600 },
);

/** Datos del inicio: total de productos activos y el próximo drop (con la fecha como texto, porque la caché guarda JSON). */
export const cachedHome = unstable_cache(
  async () => {
    const [total, drop] = await Promise.all([
      prisma.product.count({ where: { active: true } }),
      prisma.drop.findFirst({ where: { launchAt: { gt: new Date() } }, orderBy: { launchAt: "asc" }, include: { _count: { select: { waitlist: true } } } }),
    ]);
    return { total, drop: drop ? { ...drop, launchAt: drop.launchAt.toISOString() } : null };
  },
  ["home-v1"],
  { tags: [CATALOG_TAG], revalidate: 300 },
);
