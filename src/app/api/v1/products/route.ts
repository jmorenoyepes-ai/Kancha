import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { json, originOf, preflight, serializeProduct } from "@/lib/apiv1";

export const OPTIONS = preflight;

// Catálogo con filtros y paginación: /api/v1/products?category=camisetas&sport=futbol&q=retro&limit=20&offset=0
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const limit = Math.min(60, Math.max(1, Number(sp.get("limit")) || 24));
  const offset = Math.max(0, Number(sp.get("offset")) || 0);
  const q = sp.get("q")?.trim();
  const where: Prisma.ProductWhereInput = {
    active: true,
    ...(sp.get("category") ? { category: sp.get("category")! } : {}),
    ...(sp.get("sport") ? { sport: sp.get("sport")! } : {}),
    ...(sp.get("featured") === "1" ? { featured: true } : {}),
    ...(q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { subtitle: { contains: q, mode: "insensitive" } }, { tags: { has: q.toLowerCase() } }] }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: limit,
      skip: offset,
      include: { variants: { select: { size: true, stock: true, sku: true } } },
    }),
  ]);
  const origin = originOf(req);
  return json({ total, limit, offset, items: rows.map((p) => serializeProduct(p, origin)) }, 200, "public, s-maxage=60, stale-while-revalidate=300");
}
