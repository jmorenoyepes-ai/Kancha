import Link from "next/link";
import HeroStage from "@/components/home/HeroStage";
import BootExplode from "@/components/home/BootExplode";
import KitsTimeline from "@/components/home/KitsTimeline";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import Countdown from "@/components/Countdown";
import { IconArrow } from "@/components/icons";
import { cards } from "@/lib/products";
import { prisma } from "@/lib/prisma";
import { formatCOP } from "@/lib/format";
import { TEAM_TIERS } from "@/lib/team";
import { STICKERS } from "@/data/album";
import { GAMES } from "@/lib/games";

export const dynamic = "force-dynamic";

const CATS = [
  { href: "/tienda?categoria=camisetas", label: "Camisetas", model: "jersey", config: { base: "#7a1f2b", secondary: "#f2e8d5", accent: "#e3b04b", pattern: "solid", collar: "polo", retro: true } },
  { href: "/tienda?categoria=botines", label: "Guayos", model: "boot", config: { kind: "boot", upper: "#121614", sole: "#d7ff3a", accent: "#d7ff3a", laces: "#121614", stripe: "bolt" } },
  { href: "/tienda?categoria=balones", label: "Balones", model: "ball", config: { kind: "soccer", primary: "#f4f1ea", secondary: "#1d6b3c", seam: "#c9c1ad" } },
  { href: "/tienda?categoria=guantes", label: "Guantes", model: "glove", config: { palm: "#e9e4d8", back: "#e8622c", accent: "#111614" } },
];

export default async function Home() {
  const [featured, drop] = await Promise.all([
    cards({ where: { active: true, featured: true }, orderBy: { createdAt: "asc" }, take: 8 }),
    prisma.drop.findFirst({ where: { launchAt: { gt: new Date() } }, orderBy: { launchAt: "asc" }, include: { _count: { select: { waitlist: true } } } }),
  ]);

  return (
    <>
      <HeroStage />

      {/* Categorías */}
      <section className="wrap py-28" aria-labelledby="cats-title">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 id="cats-title" className="display max-w-2xl text-[clamp(2.6rem,5vw,4.4rem)]">
            Todo lo que llevas al partido
          </h2>
          <Link href="/tienda" className="link font-semibold text-chalk-2 hover:text-chalk">
            Ver los 38 productos
          </Link>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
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
            <h2 id="feat-title" className="display mt-3 text-[clamp(2.6rem,5vw,4.4rem)]">
              Los titulares
            </h2>
          </div>
          <Link href="/tienda" className="btn btn-ghost">
            Ir a la tienda
          </Link>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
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
            <h2 id="games-title" className="display mt-3 text-[clamp(2.8rem,6vw,5.4rem)]">
              Mete cinco seguidos y te ganas el 10%
            </h2>
            <p className="mt-5 max-w-md text-lg text-chalk/85">
              Dos juegos en 3D: cobra penaltis contra un arquero que aprende de ti, o ponte los guantes y ataja. El cupón no es fácil:
              hay que hacer la racha completa.
            </p>
            <Link href="/juegos" className="btn btn-primary mt-8">
              Jugar ahora <IconArrow size={18} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { k: "penaltis" as const, href: "/juegos/penaltis", model: "ball", config: { kind: "soccer", primary: "#d7ff3a", secondary: "#111614", seam: "#9cba1f" } },
              { k: "portero" as const, href: "/juegos/portero", model: "glove", config: { palm: "#d7ff3a", back: "#111614", accent: "#d7ff3a" } },
            ].map((g) => (
              <Link key={g.k} href={g.href} className="card-lift group rounded-[26px] bg-night/80 p-5 backdrop-blur">
                <ProductImage model={g.model} config={g.config} alt="" className="aspect-square transition-transform duration-500 group-hover:scale-[1.04]" />
                <p className="display mt-2 text-3xl">{GAMES[g.k].title}</p>
                <p className="mt-1 text-sm text-chalk-2">
                  {GAMES[g.k].goal} {GAMES[g.k].unit} = {GAMES[g.k].percent}% de descuento
                </p>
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
            <h2 id="drop-title" className="display mt-3 text-[clamp(2.8rem,5.5vw,5rem)]">
              {drop.name}
            </h2>
            <p className="mt-4 max-w-md text-lg text-chalk-2">{drop.description}</p>
            <div className="mt-8">
              <Countdown to={drop.launchAt.toISOString()} />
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
            <h2 id="club-title" className="display mt-3 text-[clamp(2.8rem,5.5vw,5rem)]">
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
            <h2 id="album-title" className="display mt-3 text-[clamp(2.8rem,5.5vw,5rem)]">
              Llena el álbum, gana descuentos
            </h2>
            <p className="mt-5 max-w-md text-lg text-chalk-2">
              Cada compra trae 3 cromos y cada buen partido en los juegos te da uno más. Completa una página de 6 y desbloqueas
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
                <span className="display absolute inset-0 flex items-center justify-center text-6xl text-chalk/90">{s.glyph}</span>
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
