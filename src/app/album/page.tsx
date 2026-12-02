import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ALBUM_PAGES, STICKERS } from "@/data/album";
import Sticker from "@/components/Sticker";
import ClaimPage from "@/components/ClaimPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Álbum de cromos", description: "Colecciona los 18 cromos de KANCHA y desbloquea descuentos." };

export default async function Album() {
  const session = await getSession();
  const [owned, claimed] = session
    ? await Promise.all([
        prisma.sticker.findMany({ where: { userId: session.uid }, select: { code: true } }),
        prisma.coupon.findMany({ where: { userId: session.uid, source: { startsWith: "album-" } }, select: { source: true, code: true, percent: true } }),
      ])
    : [[], []];
  const have = new Set(owned.map((o) => o.code));

  return (
    <div className="wrap pt-[calc(var(--nav-h)+48px)]">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Álbum KANCHA · Temporada 26/27</p>
          <h1 data-split className="display mt-3 text-[clamp(2.4rem,8vw,7rem)]">Mi álbum</h1>
          <p className="mt-3 max-w-xl text-lg text-chalk-2">3 cromos con cada compra hecha con tu cuenta y 1 por cada partido de 3 o más en los juegos. Las doradas son las más difíciles.</p>
        </div>
        <div className="text-right">
          <p className="display text-6xl tabular-nums">
            {have.size}
            <span className="text-3xl text-mute">/{STICKERS.length}</span>
          </p>
          <div className="mt-2 h-2 w-56 overflow-hidden rounded-full bg-night-3">
            <div className="h-full origin-left rounded-full bg-gold" style={{ transform: `scaleX(${have.size / STICKERS.length})` }} />
          </div>
        </div>
      </div>

      {!session && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-gold/50 bg-gold/10 p-6">
          <p>Ingresa a tu cuenta para ver tus cromos y reclamar los descuentos.</p>
          <Link href="/cuenta/ingresar?volver=/album" className="btn btn-gold">
            Ingresar
          </Link>
        </div>
      )}

      <div className="mt-12 space-y-14">
        {ALBUM_PAGES.map((page) => {
          const list = STICKERS.filter((s) => s.page === page.id);
          const count = list.filter((s) => have.has(s.code)).length;
          const coupon = claimed.find((c) => c.source === `album-${page.id}`);
          return (
            <section key={page.id} className="rounded-[32px] border border-line bg-[linear-gradient(180deg,#0f1e16,#0a140e)] p-6 md:p-10" aria-labelledby={`p-${page.id}`}>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id={`p-${page.id}`} className="display text-[2.3rem] sm:text-5xl">
                    {page.title}
                  </h2>
                  <p className="text-chalk-2">
                    {count} de {list.length} · Completa la página y gana {page.reward}% de descuento
                  </p>
                </div>
                {session && <ClaimPage page={page.id} ready={count === list.length} existing={coupon ? { code: coupon.code, percent: coupon.percent ?? page.reward } : null} />}
              </div>
              <div className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-6 md:gap-5">
                {list.map((s) => (
                  <Sticker key={s.code} s={s} missing={!have.has(s.code)} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
