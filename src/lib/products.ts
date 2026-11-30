import "server-only";
import type { Product, Variant } from "@prisma/client";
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
