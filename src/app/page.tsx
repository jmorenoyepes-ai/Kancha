import Link from "next/link";
import HeroStage from "@/components/home/HeroStage";
import BootExplode from "@/components/home/BootExplode";
import KitsTimeline from "@/components/home/KitsTimeline";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import Countdown from "@/components/Countdown";
import { IconArrow } from "@/components/icons";
import { cachedCards, cachedHome } from "@/lib/products";
import { formatCOP } from "@/lib/format";
import { TEAM_TIERS } from "@/lib/team";
import { STICKERS } from "@/data/album";
import { GAMES } from "@/lib/games";
import { CATEGORY_TILES, GAME_ART } from "@/data/showcase";

export const dynamic = "force-dynamic";

const CATS = CATEGORY_TILES;

export default async function Home() {
  const [featured, { drop, total }, [heroBoot]] = await Promise.all([
    cachedCards({ where: { active: true, featured: true }, orderBy: { createdAt: "asc" }, take: 8 }),
    cachedHome(),
    // el guayo del hero: el Origen Élite negro y lima resalta sobre la cancha de noche; si no está, cualquier guayo activo
    cachedCards({ where: { active: true, model: "boot", slug: "origen-elite-fg-noche" }, take: 1 }).then((r) =>
      r.length ? r : cachedCards({ where: { active: true, model: "boot" }, orderBy: { featured: "desc" }, take: 1 }),
    ),
  ]);

  return (
    <>
      <HeroStage
        boot={heroBoot ? { slug: heroBoot.slug, name: heroBoot.name, colorName: heroBoot.colorName, price: heroBoot.price, config: heroBoot.config as Record<string, unknown> } : null}
      />

      {/* Categorías */}
      <section className="wrap py-28" aria-labelledby="cats-title">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 data-split id="cats-title" className="display max-w-2xl text-[clamp(2.2rem,5vw,4.4rem)]">
            Todo lo que llevas al partido
          </h2>
          <Link href="/tienda" className="link font-semibold text-chalk-2 hover:text-chalk">
            Ver los {total} productos
          </Link>
        </div>
        <div data-stagger className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {CATS.map((c) => (
            <Link key={c.href} href={c.href} className="card-lift group relative block overflow-hidden rounded-[26px] border border-line bg-night-2">
              <ProductImage model={c.model} config={c.config} alt={c.label} className="aspect-square transition-transform duration-500 ease-[var(--ease-out-quint)] group-hover:scale-[1.04]" />
              <div className="flex items-center justify-between px-5 pb-5">
                <span className="display text-3xl">{c.label}</span>
                <span className="flex size-10 items-center justify-center rounded-full bg-night-3 transition-transform duration-200 group-hover:translate-x-1">
                  <IconArrow size={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <BootExplode />

      {/* Destacados */}
      <section className="wrap py-28" aria-labelledby="feat-title">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Lo más pedido esta semana</p>
            <h2 data-split id="feat-title" className="display mt-3 text-[clamp(2.2rem,5vw,4.4rem)]">
              Los titulares
            </h2>
          </div>
          <Link href="/tienda" className="btn btn-ghost">
            Ir a la tienda
          </Link>
        </div>
        <div data-stagger className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.slug} p={p} />
          ))}
        </div>
      </section>

      <KitsTimeline />

      {/* Juegos */}
      <section className="relative overflow-hidden border-y border-line bg-pitch" aria-labelledby="games-title">
        <div aria-hidden className="pitch-lines absolute inset-0 opacity-60" />
        <div className="wrap relative grid items-center gap-12 py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow !text-chalk">Juegos KANCHA</p>
            <h2 data-split id="games-title" className="display mt-3 text-[clamp(2.3rem,6vw,5.4rem)]">
              Mete cinco seguidos y te ganas el 10%
            </h2>
            <p className="mt-5 max-w-md text-lg text-chalk/85">
              Tres juegos en 3D: cobra penaltis contra un arquero que aprende de ti, ponte los guantes y ataja, o gana una tanda de
              penales completa. El cupón no es fácil: hay que llegar a la meta.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/juegos" className="btn btn-primary">
                Jugar ahora <IconArrow size={18} />
              </Link>
              <Link href="/app" className="btn btn-ghost">
                Jugar en el celular
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { k: "penaltis" as const, href: "/juegos/penaltis", ...GAME_ART.penaltis },
              { k: "portero" as const, href: "/juegos/portero", ...GAME_ART.portero },
              { k: "tanda" as const, href: "/juegos/tanda", ...GAME_ART.tanda },
            ].map((g, i) => (
              // en celular la tercera tarjeta va a lo ancho (imagen al lado), así las tres caben sin apretarse
              <Link
                key={g.k}
                href={g.href}
                className={`card-lift group rounded-[26px] bg-night/80 p-4 backdrop-blur ${i === 2 ? "col-span-2 flex items-center gap-4 sm:col-span-1 sm:block" : ""}`}
              >
                <ProductImage
                  model={g.model}
                  config={g.config as Record<string, unknown>}
                  alt=""
                  className={`aspect-square transition-transform duration-500 group-hover:scale-[1.04] ${i === 2 ? "w-28 shrink-0 sm:w-auto" : ""}`}
                />
                <span className="block">
                  <span className="display mt-2 block text-2xl leading-none">{GAMES[g.k].title}</span>
                  <span className="mt-1.5 block text-sm text-chalk-2">
                    {g.k === "tanda" ? "Gana en medio o más" : `${GAMES[g.k].goal} ${GAMES[g.k].unit}`} = {GAMES[g.k].percent}%
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Próximo drop */}
      {drop && (
        <section className="wrap grid items-center gap-12 py-28 lg:grid-cols-[1.1fr_1fr]" aria-labelledby="drop-title">
          <div className="relative aspect-square overflow-hidden rounded-[32px] bg-[radial-gradient(70%_60%_at_50%_45%,#2a2410_0%,#0c1912_75%)]">
            <ProductImage model={drop.model} config={drop.config as Record<string, unknown>} alt={drop.name} className="absolute inset-[10%]" />
            <span className="absolute left-5 top-5 rounded-full bg-gold px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-night">{drop.tagline}</span>
          </div>
          <div>
            <p className="eyebrow">Próximo drop</p>
            <h2 data-split id="drop-title" className="display mt-3 text-[clamp(2.3rem,5.5vw,5rem)]">
              {drop.name}
            </h2>
            <p className="mt-4 max-w-md text-lg text-chalk-2">{drop.description}</p>
            <div className="mt-8">
              <Countdown to={drop.launchAt} />
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/drops" className="btn btn-gold">
                Entrar a la lista
              </Link>
              <span className="text-chalk-2">
                <strong className="text-chalk">{formatCOP(drop.price)}</strong> · {drop._count.waitlist} en lista de espera
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Clubes */}
      <section className="border-y border-line bg-night-2" aria-labelledby="club-title">
        <div className="wrap grid gap-12 py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Uniformes para clubes</p>
            <h2 data-split id="club-title" className="display mt-3 text-[clamp(2.3rem,5.5vw,5rem)]">
              Tu equipo de la liga, vestido como profesional
            </h2>
            <p className="mt-5 max-w-md text-lg text-chalk-2">
              Diseña el uniforme, carga la lista de jugadores con nombre, número y talla, y recibe todo marcado en 10 días hábiles.
            </p>
            <Link href="/clubes" className="btn btn-primary mt-8">
              Armar el pedido del equipo
            </Link>
          </div>
          <ul className="grid content-center gap-3">
            {TEAM_TIERS.map((t, i) => (
              <li key={t.min} className="flex items-center justify-between rounded-2xl border border-line bg-night p-5">
                <span>
                  <span className="display block text-2xl">{t.label}</span>
                  {i > 0 && <span className="text-sm text-gold">Ahorras {formatCOP(TEAM_TIERS[0].unit - t.unit)} por camiseta</span>}
                </span>
                <span className="display text-3xl tabular-nums">
                  {formatCOP(t.unit)}
                  <span className="text-base text-mute"> c/u</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Álbum */}
      <section className="wrap py-28" aria-labelledby="album-title">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="eyebrow">Álbum KANCHA</p>
            <h2 data-split id="album-title" className="display mt-3 text-[clamp(2.3rem,5.5vw,5rem)]">
              Llena el álbum, gana descuentos
            </h2>
            <p className="mt-5 max-w-md text-lg text-chalk-2">
              Cada compra hecha con tu cuenta trae 3 cromos y cada buen partido en los juegos te da uno más. Completa una página de 6 y desbloqueas
              hasta un 15% de descuento.
            </p>
            <Link href="/album" className="btn btn-ghost mt-8">
              Abrir mi álbum
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {STICKERS.filter((s) => ["C03", "J01", "O05", "C06", "J03", "O03"].includes(s.code)).map((s) => (
              <div
                key={s.code}
                className="group relative aspect-[3/4] overflow-hidden rounded-2xl border-[6px] border-chalk bg-night-3 shadow-xl transition-transform duration-300 ease-[var(--ease-out-quint)] hover:-translate-y-1"
              >
                <div className="absolute inset-0" style={{ background: `radial-gradient(90% 70% at 50% 35%, ${s.hue}aa, #0c1912)` }} />
                <span className="display absolute inset-0 flex items-center justify-center text-[2.6rem] sm:text-6xl text-chalk/90">{s.glyph}</span>
                <span className="absolute inset-x-0 bottom-0 bg-chalk px-2 py-1.5 text-center">
                  <span className="display block text-sm text-night">{s.title}</span>
                </span>
                {s.rarity === "dorada" && (
                  <span aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,230,160,0.35)_50%,transparent_70%)] bg-[length:250%_100%] bg-[position:100%_0] transition-[background-position] duration-700 group-hover:bg-[position:-50%_0]" />
                )}
                <span className="absolute right-2 top-2 rounded-full bg-night/70 px-2 py-0.5 text-[10px] font-bold uppercase text-gold">{s.code}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
