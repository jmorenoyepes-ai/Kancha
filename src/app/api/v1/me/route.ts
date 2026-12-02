import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { error, json, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

// Cuenta del usuario del token: datos, cupones vigentes (los que ganó en los juegos) y últimos pedidos
export async function GET() {
  const s = await getSession();
  if (!s) return error("Inicia sesión.", 401);
  const user = await prisma.user.findUnique({
    where: { id: s.uid },
    select: {
      id: true,
      name: true,
      email: true,
      city: true,
      coupons: { where: { active: true }, select: { code: true, percent: true, amount: true, source: true, expiresAt: true } },
      orders: { orderBy: { createdAt: "desc" }, take: 10, select: { number: true, status: true, total: true, createdAt: true } },
    },
  });
  if (!user) return error("Inicia sesión.", 401);
  return json({ user });
}
