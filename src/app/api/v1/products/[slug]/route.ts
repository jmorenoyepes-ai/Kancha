import { prisma } from "@/lib/prisma";
import { error, json, originOf, preflight, serializeProduct } from "@/lib/apiv1";

export const OPTIONS = preflight;

// Detalle de producto con tallas, características, reseñas recientes y otros colores del mismo modelo
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await prisma.product.findUnique({
    where: { slug },
    include: {
      variants: { select: { size: true, stock: true, sku: true } },
      reviews: { orderBy: { createdAt: "desc" }, take: 5, select: { rating: true, title: true, body: true, createdAt: true, user: { select: { name: true } } } },
    },
  });
  if (!p || !p.active) return error("Producto no encontrado.", 404);
  const origin = originOf(req);
  const colorways = p.group
    ? await prisma.product.findMany({ where: { group: p.group, active: true, NOT: { id: p.id } }, select: { slug: true, colorName: true, colorHex: true } })
    : [];
  return json(
    {
      ...serializeProduct(p, origin, true),
      colorways,
      reviews: p.reviews.map((r) => ({ rating: r.rating, title: r.title, body: r.body, author: r.user.name.split(" ")[0], date: r.createdAt })),
    },
    200,
    "public, s-maxage=60, stale-while-revalidate=300",
  );
}
