import { describe, expect, it } from "vitest";
import { jerseyDesignSchema } from "@/lib/design";
import { cartCount, cartSubtotal, type CartItem } from "@/lib/cart";
import { shippingFor, FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/format";
import { teamPrice, SHORTS_ADD, SOCKS_ADD } from "@/lib/team";
import { cardBrand, luhn, validateCard } from "@/lib/payments";

describe("diseño de camiseta", () => {
  const ok = { base: "#111614", secondary: "#e3b04b", accent: "#e3b04b", pattern: "stripes" };

  it("acepta un diseño válido y completa los valores por defecto", () => {
    const d = jerseyDesignSchema.parse(ok);
    expect(d).toMatchObject({ collar: "v", sleeves: "short", retro: false });
  });

  it("rechaza colores, patrones, nombres y números inválidos", () => {
    expect(jerseyDesignSchema.safeParse({ ...ok, base: "red" }).success).toBe(false);
    expect(jerseyDesignSchema.safeParse({ ...ok, pattern: "polka" }).success).toBe(false);
    expect(jerseyDesignSchema.safeParse({ ...ok, name: "NOMBRE-MUY-LARGO" }).success).toBe(false);
    expect(jerseyDesignSchema.safeParse({ ...ok, number: "100" }).success).toBe(false);
    expect(jerseyDesignSchema.safeParse({ ...ok, number: "7a" }).success).toBe(false);
  });
});

describe("carrito", () => {
  const items = [
    { productId: "a", price: 100000, qty: 2 },
    { productId: "b", price: 35000, qty: 1 },
  ] as CartItem[];

  it("suma subtotal y unidades", () => {
    expect(cartSubtotal(items)).toBe(235000);
    expect(cartCount(items)).toBe(3);
    expect(cartSubtotal([])).toBe(0);
  });

  it("el envío es gratis desde el mínimo y en carrito vacío", () => {
    expect(shippingFor(0)).toBe(0);
    expect(shippingFor(FREE_SHIPPING_FROM - 1)).toBe(SHIPPING_FEE);
    expect(shippingFor(FREE_SHIPPING_FROM)).toBe(0);
  });
});

describe("precios de club", () => {
  it("baja el precio por volumen y suma pantaloneta y medias", () => {
    expect(teamPrice(8, false, false).unit).toBe(149900);
    expect(teamPrice(15, false, false).unit).toBe(134900);
    expect(teamPrice(30, false, false).unit).toBe(119900);
    expect(teamPrice(10, true, true)).toMatchObject({ unit: 149900 + SHORTS_ADD + SOCKS_ADD, total: (149900 + SHORTS_ADD + SOCKS_ADD) * 10 });
  });
});

describe("tarjeta (validación compartida cliente/servidor)", () => {
  const now = new Date("2026-12-02");
  it("Luhn y marca", () => {
    expect(luhn("4242424242424242")).toBe(true);
    expect(luhn("4242424242424241")).toBe(false);
    expect(cardBrand("4242")).toBe("Visa");
    expect(cardBrand("5555")).toBe("Mastercard");
  });
  it("detecta tarjeta vencida y CVC corto", () => {
    const e = validateCard({ number: "4242 4242 4242 4242", holder: "Juan Pérez", exp: "01/25", cvc: "1" }, now);
    expect(e.exp).toBeTruthy();
    expect(e.cvc).toBeTruthy();
    expect(Object.keys(validateCard({ number: "4242 4242 4242 4242", holder: "Juan Pérez", exp: "12/29", cvc: "123" }, now))).toHaveLength(0);
  });
});

import { penaltyKeeper } from "@/lib/games";
describe("dificultad de penaltis", () => {
  it("el arquero mejora con la racha pero con topes alcanzables", () => {
    const a = penaltyKeeper(0, 0.85), b = penaltyKeeper(4, 0.85);
    expect(b.speed).toBeGreaterThan(a.speed);
    expect(b.read).toBeLessThanOrEqual(0.6);
    expect(b.delay).toBeGreaterThanOrEqual(0.14);
    expect(penaltyKeeper(20, 0).reach).toBeCloseTo(0.9);
  });
});
