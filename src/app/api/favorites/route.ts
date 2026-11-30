import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, ok, parse } from "@/lib/api";

export async function GET() {
  const s = await getSession();
  if (!s) return ok({ ids: [] });
  const favs = await prisma.favorite.findMany({ where: { userId: s.uid }, select: { productId: true } });
  return ok({ ids: favs.map((f) => f.productId) });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return fail("Ingresa a tu cuenta para guardar favoritos.", 401);
  const p = await parse(req, z.object({ productId: z.string() }));
  if ("res" in p) return p.res;
  const key = { userId_productId: { userId: s.uid, productId: p.data.productId } };
  const existing = await prisma.favorite.findUnique({ where: key });
  if (existing) {
    await prisma.favorite.delete({ where: key });
    return ok({ saved: false });
  }
  await prisma.favorite.create({ data: { userId: s.uid, productId: p.data.productId } });
  return ok({ saved: true });
}
