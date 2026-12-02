import { beforeEach, describe, expect, it, vi } from "vitest";

// base de datos simulada: cada prueba define el cupón que "existe"
const db = vi.hoisted(() => ({ coupon: null as Record<string, unknown> | null }));
vi.mock("@/lib/prisma", () => ({ prisma: { coupon: { findUnique: async () => db.coupon } } }));

import { checkCoupon, randomCode } from "@/lib/coupons";

const base = { code: "GOL-ABC123", active: true, expiresAt: null, maxUses: null, uses: 0, userId: null, minTotal: 0, percent: 10, amount: null };

describe("checkCoupon", () => {
  beforeEach(() => {
    db.coupon = { ...base };
  });

  it("aplica un porcentaje sobre el subtotal", async () => {
    expect(await checkCoupon(" gol-abc123 ", 200000)).toEqual({ ok: true, code: "GOL-ABC123", discount: 20000, label: "10% de descuento" });
  });

  it("un monto fijo nunca supera el subtotal", async () => {
    db.coupon = { ...base, percent: null, amount: 50000 };
    const r = await checkCoupon("GOL-ABC123", 30000);
    expect(r.ok && r.discount).toBe(30000);
  });

  it("rechaza código vacío, inexistente o inactivo", async () => {
    expect((await checkCoupon("   ", 1000)).ok).toBe(false);
    db.coupon = null;
    expect((await checkCoupon("NADA", 1000)).ok).toBe(false);
    db.coupon = { ...base, active: false };
    expect((await checkCoupon("GOL-ABC123", 1000)).ok).toBe(false);
  });

  it("rechaza cupones vencidos o agotados", async () => {
    db.coupon = { ...base, expiresAt: new Date(Date.now() - 1000) };
    expect(await checkCoupon("GOL-ABC123", 1000)).toEqual({ ok: false, error: "Ese código ya venció." });
    db.coupon = { ...base, maxUses: 1, uses: 1 };
    expect(await checkCoupon("GOL-ABC123", 1000)).toEqual({ ok: false, error: "Ese código ya se usó." });
  });

  it("un cupón personal solo sirve a su dueño", async () => {
    db.coupon = { ...base, userId: "u1" };
    expect((await checkCoupon("GOL-ABC123", 1000, "u2")).ok).toBe(false);
    expect((await checkCoupon("GOL-ABC123", 1000, null)).ok).toBe(false);
    expect((await checkCoupon("GOL-ABC123", 1000, "u1")).ok).toBe(true);
  });

  it("respeta la compra mínima", async () => {
    db.coupon = { ...base, minTotal: 100000 };
    expect((await checkCoupon("GOL-ABC123", 99999)).ok).toBe(false);
    expect((await checkCoupon("GOL-ABC123", 100000)).ok).toBe(true);
  });
});

describe("randomCode", () => {
  it("usa el prefijo y 6 caracteres sin ambiguos (sin 0, O, 1, I)", () => {
    for (let i = 0; i < 200; i++) expect(randomCode("MURO")).toMatch(/^MURO-[A-HJ-NP-Z2-9]{6}$/);
  });
});
