import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return fail("Ingresa a tu cuenta para opinar.", 401);
  const p = await parse(
    req,
    z.object({
      productId: z.string(),
      rating: z.number().int().min(1).max(5),
      title: z.string().trim().min(3, "Pon un título corto.").max(80),
      body: z.string().trim().min(10, "Cuéntanos un poco más (mínimo 10 caracteres).").max(1200),
    }),
  );
  if ("res" in p) return p.res;
  const { productId, ...rest } = p.data;
  // Solo quien compró el producto puede opinar
  const bought = await prisma.orderItem.findFirst({ where: { productId, order: { userId: s.uid, status: { not: "CANCELLED" } } } });
  if (!bought) return fail("Solo puedes opinar sobre productos que compraste con tu cuenta.", 403);
  await prisma.review.upsert({
    where: { productId_userId: { productId, userId: s.uid } },
    update: rest,
    create: { productId, userId: s.uid, ...rest },
  });
  return ok();
}
