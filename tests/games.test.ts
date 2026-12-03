import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";

// Anti-trampa de los juegos: se prueba la ruta real con la base y la sesión simuladas
const st = vi.hoisted(() => ({ session: null as null | { uid: string; role: string; name: string }, jtis: new Set<string>(), coupons: [] as unknown[], recent: null as unknown }));
vi.mock("@/lib/auth", () => ({ getSession: async () => st.session }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    gameScore: {
      create: async ({ data }: { data: { jti: string } }) => {
        if (st.jtis.has(data.jti)) throw new Error("unique");
        st.jtis.add(data.jti);
      },
    },
    sticker: { upsert: async () => ({}) },
    coupon: { findFirst: async () => st.recent, create: async ({ data }: { data: unknown }) => st.coupons.push(data) },
  },
}));

import { POST } from "@/app/api/games/route";
import { GAMES } from "@/lib/games";

const call = (body: unknown) => POST(new Request("http://x/api/games", { method: "POST", body: JSON.stringify(body) }));
const secret = new TextEncoder().encode((process.env.AUTH_SECRET || "dev") + ":games");
// token de una partida que empezó hace `agoMs` milisegundos
const tokenFrom = (game: "penaltis" | "portero" | "tanda", agoMs: number) =>
  new SignJWT({ game, t: Date.now() - agoMs, jti: crypto.randomUUID() }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("30m").sign(secret);

describe("juegos: anti-trampa y cupones", () => {
  beforeEach(() => {
    st.session = null;
    st.coupons = [];
    st.recent = null;
  });

  it("start entrega un token de partida", async () => {
    const r = await call({ action: "start", game: "penaltis" });
    expect(r.status).toBe(200);
    expect((await r.json()).token).toMatch(/^ey/);
  });

  it("rechaza un puntaje imposible para el tiempo jugado", async () => {
    const r = await call({ action: "finish", token: await tokenFrom("penaltis", 2000), score: 5 });
    expect(r.status).toBe(400);
  });

  it("rechaza tokens falsos y tokens reutilizados", async () => {
    expect((await call({ action: "finish", token: "falso", score: 1 })).status).toBe(400);
    const t = await tokenFrom("portero", 60000);
    expect((await call({ action: "finish", token: t, score: 2 })).status).toBe(200);
    expect((await call({ action: "finish", token: t, score: 2 })).status).toBe(409);
  });

  it("sin sesión no hay cupón: pide iniciar sesión", async () => {
    const r = await call({ action: "finish", token: await tokenFrom("penaltis", 60000), score: GAMES.penaltis.goal });
    expect(await r.json()).toMatchObject({ reason: "login" });
    expect(st.coupons).toHaveLength(0);
  });

  it("con sesión y meta cumplida crea un cupón personal de un uso", async () => {
    st.session = { uid: "u1", role: "CUSTOMER", name: "Hincha Kancha" };
    const r = await call({ action: "finish", token: await tokenFrom("portero", 60000), score: GAMES.portero.goal });
    const d = await r.json();
    expect(d.coupon).toMatchObject({ percent: GAMES.portero.percent });
    expect(d.coupon.code).toMatch(/^MURO-/);
    expect(st.coupons[0]).toMatchObject({ userId: "u1", maxUses: 1, source: "portero" });
  });

  it("máximo un cupón por juego cada 24 horas", async () => {
    st.session = { uid: "u1", role: "CUSTOMER", name: "Hincha" };
    st.recent = { id: "c1" };
    const r = await call({ action: "finish", token: await tokenFrom("penaltis", 60000), score: 6 });
    expect(await r.json()).toMatchObject({ reason: "cooldown" });
    expect(st.coupons).toHaveLength(0);
  });

  it("tanda de penales: puntaje máximo 3, tiempo mínimo y cupón TANDA", async () => {
    expect((await call({ action: "finish", token: await tokenFrom("tanda", 600000), score: 4 })).status).toBe(400);
    expect((await call({ action: "finish", token: await tokenFrom("tanda", 8000), score: 3 })).status).toBe(400);
    st.session = { uid: "u2", role: "CUSTOMER", name: "Hincha" };
    const d = await (await call({ action: "finish", token: await tokenFrom("tanda", 60000), score: 2 })).json();
    expect(d.coupon).toMatchObject({ percent: GAMES.tanda.percent });
    expect(d.coupon.code).toMatch(/^TANDA-/);
  });

  it("valida la entrada (juego inexistente, puntaje negativo)", async () => {
    expect((await call({ action: "start", game: "tetris" })).status).toBe(422);
    expect((await call({ action: "finish", token: "x", score: -1 })).status).toBe(422);
  });
});
