import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { error, json, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

const schema = z.object({
  items: z.array(z.object({ productId: z.string(), size: z.string() })).max(50),
});

// Stock actual de lo que hay en un carrito (web y app): sirve para avisar antes de pagar
// si algo se agotó, se ocultó o le quedan menos unidades. El pago vuelve a validar todo.
export async function POST(req: Request) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return error("Carrito inválido.", 422);
  const ids = [...new Set(body.data.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, include: { variants: true } });
  return json({
    items: body.data.items.map((i) => {
      const p = products.find((x) => x.id === i.productId);
      const v = p?.variants.find((x) => x.size === i.size);
      return { productId: i.productId, size: i.size, active: !!p?.active, stock: p?.active && v ? v.stock : 0, price: p?.price ?? null };
    }),
  });
}
