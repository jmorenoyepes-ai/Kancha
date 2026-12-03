import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { formatCOP, formatDate, STATUS_LABEL } from "@/lib/format";
import { groupColors, toCard } from "@/lib/products";
import { STICKERS } from "@/data/album";
import ProductCard from "@/components/ProductCard";
import LogoutButton from "@/components/account/LogoutButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

export default async function Account() {
  const user = await getUser();
  if (!user) redirect("/cuenta/ingresar");
  const [orders, favs, coupons, stickers, teams] = await Promise.all([
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, include: { items: true } }),
    prisma.favorite.findMany({ where: { userId: user.id }, include: { product: { include: { variants: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.coupon.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.sticker.count({ where: { userId: user.id } }),
    prisma.teamOrder.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const colors = await groupColors(favs.map((f) => f.product));
  const now = new Date();

  return (
    <div className="wrap pt-[calc(var(--nav-h)+48px)]">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8">
        <div>
          <p className="eyebrow">Mi cuenta</p>
          <h1 className="display mt-3 text-[clamp(2.4rem,7vw,6rem)]">Hola, {user.name.split(" ")[0]}</h1>
          <p className="mt-2 text-chalk-2">
            {user.email} · Hincha desde {formatDate(user.createdAt)}
          </p>
        </div>
        <div className="flex gap-2">
          {user.role === "ADMIN" && (
            <Link href="/admin" className="btn btn-primary">
              Panel de administración
            </Link>
          )}
          <Link href="/cuenta/configuracion" className="btn btn-ghost">
            Configuración
          </Link>
          <LogoutButton />
        </div>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Pedidos" value={orders.length} />
        <Stat label="Favoritos" value={favs.length} />
        <Stat label="Cupones activos" value={coupons.filter((c) => c.active && c.uses < (c.maxUses ?? Infinity) && (!c.expiresAt || c.expiresAt > now)).length} />
        <Stat label={`Cromos de ${STICKERS.length}`} value={stickers} href="/album" />
      </div>

      <section className="mt-16" aria-labelledby="o-title">
        <h2 id="o-title" className="display text-4xl">
          Mis pedidos
        </h2>
        {orders.length === 0 ? (
          <p className="mt-4 text-chalk-2">
            Todavía no has comprado nada.{" "}
            <Link href="/tienda" className="link text-gold">
              Ir a la tienda
            </Link>
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-line rounded-[24px] border border-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/pedido/${o.number}`} className="flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:bg-night-2">
                  <span>
                    <span className="block font-semibold">{o.number}</span>
                    <span className="text-sm text-mute">
                      {formatDate(o.createdAt)} · {o.items.reduce((a, i) => a + i.qty, 0)} productos
                    </span>
                  </span>
                  <span className="flex items-center gap-4">
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${o.status === "CANCELLED" ? "bg-burgundy text-chalk" : o.status === "DELIVERED" ? "bg-pitch text-chalk" : "bg-gold/15 text-gold"}`}>
                      {STATUS_LABEL[o.status]}
                    </span>
                    <span className="font-semibold tabular-nums">{formatCOP(o.total)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {coupons.length > 0 && (
        <section className="mt-16" aria-labelledby="c-title">
          <h2 id="c-title" className="display text-4xl">
            Mis cupones
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {coupons.map((c) => {
              const used = c.maxUses !== null && c.uses >= c.maxUses;
              const expired = c.expiresAt && c.expiresAt < now;
              return (
                <div key={c.id} className={`rounded-2xl border border-dashed p-5 ${used || expired ? "border-line opacity-50" : "border-gold"}`}>
                  <p className="display text-3xl tracking-wide">{c.code}</p>
                  <p className="text-sm text-chalk-2">
                    {c.percent}% de descuento · {c.source === "penaltis" ? "Ganado en penaltis" : c.source === "portero" ? "Ganado en El muro" : c.source === "tanda" ? "Ganado en la tanda de penales" : "Álbum completo"}
                  </p>
                  <p className="mt-2 text-xs text-mute">
                    {used ? "Ya lo usaste" : expired ? "Venció" : c.expiresAt ? `Vence el ${formatDate(c.expiresAt)}` : "Sin vencimiento"}
                    {c.minTotal ? ` · Compra mínima ${formatCOP(c.minTotal)}` : ""}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {teams.length > 0 && (
        <section className="mt-16" aria-labelledby="t-title">
          <h2 id="t-title" className="display text-4xl">
            Pedidos de club
          </h2>
          <ul className="mt-6 space-y-2">
            {teams.map((t) => (
              <li key={t.id} className="flex flex-wrap justify-between gap-3 rounded-2xl border border-line p-5">
                <span>
                  <span className="block font-semibold">
                    {t.teamName} · {t.number}
                  </span>
                  <span className="text-sm text-mute">
                    {t.quantity} uniformes · {formatDate(t.createdAt)}
                  </span>
                </span>
                <span className="flex items-center gap-4">
                  <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-bold capitalize text-gold">{t.status}</span>
                  <span className="font-semibold tabular-nums">{formatCOP(t.total)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16" aria-labelledby="f-title">
        <h2 id="f-title" className="display text-4xl">
          Favoritos
        </h2>
        {favs.length === 0 ? (
          <p className="mt-4 text-chalk-2">Toca el corazón en cualquier producto para guardarlo aquí.</p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
            {favs.map((f) => (
              <ProductCard key={f.productId} p={toCard(f.product, colors)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const inner = (
    <>
      <span className="display block text-5xl tabular-nums">{value}</span>
      <span className="text-sm text-chalk-2">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className="card-lift rounded-2xl border border-line bg-night-2 p-5">
      {inner}
    </Link>
  ) : (
    <div className="rounded-2xl border border-line bg-night-2 p-5">{inner}</div>
  );
}
