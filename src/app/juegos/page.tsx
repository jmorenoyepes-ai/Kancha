import type { Metadata } from "next";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { GAMES, type GameId } from "@/lib/games";
import ProductImage from "@/components/ProductImage";
import { IconArrow } from "@/components/icons";
import { GAME_ART } from "@/data/showcase";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Juegos y cupones", description: "Gana cupones de descuento cobrando penaltis, atajando remates o ganando una tanda de penales en 3D." };

const ART: Record<GameId, { model: string; config: object; how: string[] }> = {
  penaltis: {
    ...GAME_ART.penaltis,
    how: ["Apunta con el ratón a cualquier punto del arco.", "Mantén presionado: la barra de potencia sube y baja.", "Suelta en el punto justo. Arriba del todo, se va por encima.", "El arquero aprende hacia dónde pateas."],
  },
  portero: {
    ...GAME_ART.portero,
    how: ["Tus guantes siguen el ratón o tu dedo.", "Los remates salen de cualquier punto del campo.", "Con el tiempo patean más fuerte, con efecto y con bote.", "Tres goles en contra y se acaba."],
  },
  tanda: {
    ...GAME_ART.tanda,
    how: ["Elige fácil, medio, difícil o imposible.", "Una moneda decide si empiezas pateando o atajando.", "Cinco cobros por lado, por turnos; al atajar, el tiro viene desde el punto penal.", "Empate después de cinco: muerte súbita."],
  },
};

// las tablas de posiciones se guardan 30 s: la página abre sin esperar a la base en cada visita
const getBoards = unstable_cache(
  () =>
    Promise.all(
      (Object.keys(GAMES) as GameId[]).map((g) =>
        prisma.gameScore.findMany({ where: { game: g, score: { gt: 0 } }, orderBy: [{ score: "desc" }, { createdAt: "asc" }], take: 5, select: { alias: true, score: true } }),
      ),
    ),
  ["juegos-tablas-v1"],
  { revalidate: 30 },
);

export default async function Juegos() {
  const boards = await getBoards();
  return (
    <div className="wrap pt-[calc(var(--nav-h)+48px)]">
      <p className="eyebrow">Juegos KANCHA</p>
      <h1 data-split className="display mt-3 max-w-4xl text-[clamp(2.4rem,7vw,6rem)]">Gánate el descuento en la cancha</h1>
      <p className="mt-4 max-w-2xl text-lg text-chalk-2">
        Cada juego da un cupón personal si llegas a la meta. Necesitas una cuenta para reclamarlo y puedes ganar uno por juego cada 24 horas. Los buenos
        partidos (3 o más) también suman cromos al álbum.
      </p>
      <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {(Object.keys(GAMES) as GameId[]).map((g, i) => (
          <article key={g} className="overflow-hidden rounded-[32px] border border-line bg-night-2">
            <div className="relative aspect-[16/9] bg-[radial-gradient(70%_80%_at_50%_40%,#1d6b3c_0%,#0c1912_80%)]">
              <ProductImage model={ART[g].model} config={ART[g].config as Record<string, unknown>} alt="" className="absolute inset-[12%]" />
              <span className="absolute left-5 top-5 rounded-full bg-gold px-3 py-1.5 text-xs font-bold uppercase text-night">
                {g === "tanda" ? "Gana en medio o más" : `${GAMES[g].goal} ${GAMES[g].unit}`} = {GAMES[g].percent}% off
              </span>
            </div>
            <div className="p-7">
              <h2 className="display text-[2.3rem] sm:text-5xl">{GAMES[g].title}</h2>
              <ol className="mt-4 space-y-2 text-chalk-2">
                {ART[g].how.map((h, n) => (
                  <li key={h} className="flex gap-3">
                    <span className="display text-xl text-gold">{n + 1}</span>
                    {h}
                  </li>
                ))}
              </ol>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
                <Link href={`/juegos/${g}`} className="btn btn-primary">
                  Jugar <IconArrow size={18} />
                </Link>
                <div className="min-w-48">
                  <p className="label">Tabla de posiciones</p>
                  {boards[i].length === 0 ? (
                    <p className="mt-1 text-sm text-mute">Nadie ha jugado todavía.</p>
                  ) : (
                    <ol className="mt-1 text-sm">
                      {boards[i].map((r, n) => (
                        <li key={n} className="flex justify-between gap-6 py-0.5">
                          <span className="truncate text-chalk-2">
                            {n + 1}. {r.alias}
                          </span>
                          <span className="tabular-nums">{r.score}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
