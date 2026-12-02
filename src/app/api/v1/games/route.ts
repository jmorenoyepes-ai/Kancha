import { prisma } from "@/lib/prisma";
import { GAMES } from "@/lib/games";
import { json, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

// Reglas de los dos juegos (las mismas de la web) y tabla de posiciones de cada uno.
// Para jugar: POST /api/games { action: "start", game } → token; al terminar { action: "finish", token, score }.
// Con "Authorization: Bearer" el cupón ganado queda en la cuenta del usuario.
export async function GET() {
  const games = await Promise.all(
    (Object.keys(GAMES) as (keyof typeof GAMES)[]).map(async (id) => ({
      id,
      ...GAMES[id],
      leaderboard: await prisma.gameScore.findMany({
        where: { game: id, score: { gt: 0 } },
        orderBy: [{ score: "desc" }, { createdAt: "asc" }],
        take: 10,
        select: { alias: true, score: true },
      }),
    })),
  );
  return json({ games }, 200, "public, s-maxage=30");
}
