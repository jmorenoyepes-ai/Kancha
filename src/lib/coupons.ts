import "server-only";
import { prisma } from "./prisma";

export type CouponCheck =
  | { ok: true; code: string; discount: number; label: string }
  | { ok: false; error: string };

export async function checkCoupon(rawCode: string, subtotal: number, userId?: string | null): Promise<CouponCheck> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false, error: "Escribe un código." };
  const c = await prisma.coupon.findUnique({ where: { code } });
  if (!c || !c.active) return { ok: false, error: "Ese código no existe o ya no está activo." };
  if (c.expiresAt && c.expiresAt < new Date()) return { ok: false, error: "Ese código ya venció." };
  if (c.maxUses !== null && c.uses >= c.maxUses) return { ok: false, error: "Ese código ya se usó." };
  if (c.userId && c.userId !== userId) return { ok: false, error: "Ese código es personal: inicia sesión con la cuenta que lo ganó." };
  if (subtotal < c.minTotal)
    return { ok: false, error: `Este código aplica para compras desde $${c.minTotal.toLocaleString("es-CO")}.` };
  const discount = c.percent ? Math.round((subtotal * c.percent) / 100) : Math.min(c.amount ?? 0, subtotal);
  const label = c.percent ? `${c.percent}% de descuento` : `$${(c.amount ?? 0).toLocaleString("es-CO")} de descuento`;
  return { ok: true, code, discount, label };
}

export function randomCode(prefix: string) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${prefix}-${s}`;
}
