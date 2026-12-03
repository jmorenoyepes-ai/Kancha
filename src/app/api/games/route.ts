import { z } from "zod";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, ok, parse } from "@/lib/api";
import { randomCode } from "@/lib/coupons";
import { GAMES, type GameId } from "@/lib/games";
import { drawStickers } from "@/data/album";

const secret = () => new TextEncoder().encode((process.env.AUTH_SECRET || "dev") + ":games");

// Tabla de posiciones
export async function GET(req: Request) {
  const game = new URL(req.url).searchParams.get("game") as GameId | null;
  if (!game || !(game in GAMES)) return fail("Juego inválido.");
  const rows = await prisma.gameScore.findMany({ where: { game, score: { gt: 0 } }, orderBy: [{ score: "desc" }, { createdAt: "asc" }], take: 10, select: { alias: true, score: true } });
  return ok({ rows });
}

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), game: z.enum(["penaltis", "portero", "tanda"]) }),
  z.object({ action: z.literal("finish"), token: z.string(), score: z.number().int().min(0).max(500), alias: z.string().trim().max(16).optional() }),
]);

export async function POST(req: Request) {
  const p = await parse(req, schema);
  if ("res" in p) return p.res;
  const s = await getSession();

  if (p.data.action === "start") {
    const token = await new SignJWT({ game: p.data.game, t: Date.now(), jti: crypto.randomUUID() })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("30m")
      .sign(secret());
    return ok({ token });
  }

  let payload: { game: GameId; t: number; jti: string };
  try {
    payload = (await jwtVerify(p.data.token, secret())).payload as unknown as { game: GameId; t: number; jti: string };
  } catch {
    return fail("La partida expiró. Empieza otra.", 400);
  }
  const rules = GAMES[payload.game];
  const elapsed = Date.now() - payload.t;
  const score = p.data.score;
  if ("max" in rules && score > rules.max) return fail("Puntuación inválida.", 400);
  if (score > 0 && elapsed < score * rules.minMsPerUnit) return fail("Esa puntuación no cuadra con el tiempo de juego.", 400);

  const alias = (p.data.alias || s?.name?.split(" ")[0] || "Anónimo").slice(0, 16);
  // cada token se puede usar una sola vez (jti único en la base)
  try {
    await prisma.gameScore.create({ data: { game: payload.game, score, alias, userId: s?.uid, jti: payload.jti } });
  } catch {
    return fail("Esta partida ya se registró. Empieza otra.", 409);
  }

  const result: { coupon?: { code: string; percent: number }; sticker?: string; reason?: string } = {};

  // Cromo por un buen partido (3+)
  if (s && score >= 3) {
    const [st] = drawStickers(1);
    await prisma.sticker.upsert({
      where: { userId_code: { userId: s.uid, code: st.code } },
      update: {},
      create: { userId: s.uid, code: st.code, source: payload.game },
    });
    result.sticker = st.code;
  }

  if (score >= rules.goal) {
    if (!s) {
      result.reason = "login";
    } else {
      const since = new Date(Date.now() - 24 * 3600 * 1000);
      const recent = await prisma.coupon.findFirst({ where: { userId: s.uid, source: payload.game, createdAt: { gte: since } } });
      if (recent) result.reason = "cooldown";
      else {
        const code = randomCode(rules.prefix);
        await prisma.coupon.create({
          data: {
            code,
            percent: rules.percent,
            maxUses: 1,
            userId: s.uid,
            source: payload.game,
            minTotal: 100000,
            expiresAt: new Date(Date.now() + 7 * 86400000),
          },
        });
        result.coupon = { code, percent: rules.percent };
      }
    }
  }
  return ok(result);
}
