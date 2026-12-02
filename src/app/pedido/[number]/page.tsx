import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { checkOrderToken, getSession } from "@/lib/auth";
import { formatCOP, formatDateTime, STATUS_LABEL } from "@/lib/format";
import { STICKERS } from "@/data/album";
import ProductImage from "@/components/ProductImage";
import StickerReveal from "@/components/StickerReveal";
import { PATTERN_LABEL, type JerseyDesign } from "@/lib/design";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

const FLOW = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] as const;

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { number } = await params;
  const sp = await searchParams;
  const order = await prisma.order.findUnique({ where: { number }, include: { items: { include: { product: { select: { model: true, config: true, slug: true } } } } } });
  if (!order) notFound();

  // Acceso: dueño de la cuenta, admin, o el navegador que hizo la compra
  const session = await getSession();
  const jar = await cookies();
  const mine = (jar.get("kancha_orders")?.value ?? "").split(",").includes(order.number);
  const allowed = mine || (session && (session.uid === order.userId || session.role === "ADMIN")) || checkOrderToken(order.number, order.email, sp.t);
  if (!allowed) notFound();

  const fresh = sp.nuevo === "1";
  const stickers = (sp.cromos ?? "").split(",").map((c) => STICKERS.find((s) => s.code === c)).filter(Boolean) as typeof STICKERS;
  const stepIndex = order.status === "PENDING" ? 0 : FLOW.indexOf(order.status as (typeof FLOW)[number]);

  return (
    <div className="wrap max-w-5xl pt-[calc(var(--nav-h)+48px)]">
      <p className="eyebrow">Pedido {order.number}</p>
      <h1 className="display mt-3 text-[clamp(2.4rem,7vw,6rem)]">{fresh ? (order.status === "PENDING" ? "Pedido confirmado" : "¡Golazo! Pago aprobado") : STATUS_LABEL[order.status]}</h1>
      <p className="mt-3 max-w-xl text-lg text-chalk-2">
        {fresh ? "Guarda el número del pedido para consultarlo cuando quieras. " : ""}
        {order.status === "CANCELLED" ? "Este pedido fue cancelado y el stock se devolvió." : `Entrega en ${order.city}, ${order.department}.`}
      </p>

      {order.status !== "CANCELLED" && (
        <ol className="mt-10 grid grid-cols-4 gap-2" aria-label="Estado del pedido">
          {["Pagado", "Preparando", "En camino", "Entregado"].map((label, i) => (
            <li key={label}>
              <span className={`block h-1.5 rounded-full ${i <= stepIndex && order.status !== "PENDING" ? "bg-gold" : i === 0 ? "bg-gold/40" : "bg-line"}`} />
              <span className={`mt-2 block text-xs sm:text-sm ${i <= stepIndex ? "text-chalk" : "text-mute"}`}>{i === 0 && order.status === "PENDING" ? "Pago contra entrega" : label}</span>
            </li>
          ))}
        </ol>
      )}

      {stickers.length > 0 && <StickerReveal stickers={stickers} />}

      <div className="mt-12 grid gap-8 md:grid-cols-[1.4fr_1fr]">
        <section className="rounded-[28px] border border-line p-6">
          <h2 className="display text-3xl">Productos</h2>
          <ul className="mt-4 divide-y divide-line">
            {order.items.map((it) => (
              <li key={it.id} className="flex items-center gap-4 py-4">
                {it.product && (
                  <ProductImage
                    model={it.product.model}
                    config={{ ...(it.product.config as object), ...((it.custom as { name?: string; number?: string }) ?? {}) }}
                    alt={it.name}
                    className="size-16 shrink-0 rounded-xl bg-night-2"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{it.name}</span>
                  <span className="block text-sm text-mute">
                    {it.color} · Talla {it.size} · x{it.qty}
                    {(it.custom as { name?: string } | null)?.name ? ` · ${(it.custom as { name?: string }).name}` : ""}
                  </span>
                  <DesignChips custom={it.custom} />
                </span>
                <span className="tabular-nums">{formatCOP(it.unitPrice * it.qty)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-6">
          <div className="rounded-[28px] border border-line p-6">
            <dl className="space-y-2 text-sm">
              <Row k="Subtotal" v={formatCOP(order.subtotal)} />
              {order.discount > 0 && <Row k={`Descuento (${order.couponCode})`} v={`-${formatCOP(order.discount)}`} />}
              <Row k="Envío" v={order.shipping ? formatCOP(order.shipping) : "Gratis"} />
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <dt className="font-semibold">Total</dt>
                <dd className="display text-3xl">{formatCOP(order.total)}</dd>
              </div>
            </dl>
          </div>
          <div className="rounded-[28px] border border-line p-6 text-sm">
            <p className="font-semibold">Pago</p>
            <p className="text-chalk-2">{order.paymentDetail}</p>
            <p className="mt-1 text-xs text-mute">Referencia {order.paymentRef}</p>
            <p className="mt-4 font-semibold">Envío a</p>
            <p className="text-chalk-2">
              {order.name}
              <br />
              {order.address}
              <br />
              {order.city}, {order.department}
            </p>
            <p className="mt-4 text-xs text-mute">Pedido hecho el {formatDateTime(order.createdAt)}</p>
          </div>
        </section>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/tienda" className="btn btn-primary">
          Seguir comprando
        </Link>
        {session ? (
          <Link href="/cuenta" className="btn btn-ghost">
            Ver mis pedidos
          </Link>
        ) : (
          <Link href="/cuenta/registro" className="btn btn-ghost">
            Crear cuenta para seguir tus pedidos
          </Link>
        )}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-chalk-2">{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}

function DesignChips({ custom }: { custom: unknown }) {
  const c = custom as { name?: string; number?: string; design?: Partial<JerseyDesign> } | null;
  const d = c?.design;
  if (!c || (!d && !c.name && !c.number)) return null;
  const swatch = (hex: string | undefined, label: string) =>
    hex ? (
      <span className="inline-flex items-center gap-1.5" key={label}>
        <span className="size-3.5 rounded-full ring-1 ring-white/20" style={{ background: hex }} />
        {label}
      </span>
    ) : null;
  return (
    <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-night-2 px-3 py-2 text-xs text-chalk-2">
      {c.name && <span>Nombre: <strong className="text-chalk">{c.name}</strong></span>}
      {c.number && <span>Número: <strong className="text-chalk">{c.number}</strong></span>}
      {d?.pattern && <span>Patrón: {PATTERN_LABEL[d.pattern]}</span>}
      {d?.collar && <span>Cuello: {{ v: "en V", round: "redondo", polo: "polo" }[d.collar]}</span>}
      {d?.sleeves === "long" && <span>Manga larga</span>}
      {d?.numberStyle && d.numberStyle !== "modern" && <span>Números: {{ classic: "clásicos", outline: "con contorno" }[d.numberStyle as "classic" | "outline"]}</span>}
      {d?.retro && <span>Retro</span>}
      {swatch(d?.base, "Principal")}
      {swatch(d?.secondary, "Patrón")}
      {swatch(d?.accent, "Detalles")}
      {swatch(d?.printColor, "Estampado")}
    </span>
  );
}
