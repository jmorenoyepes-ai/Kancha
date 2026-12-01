import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCOP, formatDateTime, STATUS_LABEL } from "@/lib/format";

export default async function AdminHome() {
  const now = new Date();
  const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const from14 = new Date(startDay.getTime() - 13 * 86400000);
  const valid = { status: { not: "CANCELLED" as const } };

  const [today, month, all, recent, lowStock, last14, users, teams] = await Promise.all([
    prisma.order.aggregate({ where: { ...valid, createdAt: { gte: startDay } }, _sum: { total: true }, _count: true }),
    prisma.order.aggregate({ where: { ...valid, createdAt: { gte: startMonth } }, _sum: { total: true }, _count: true }),
    prisma.order.aggregate({ where: valid, _avg: { total: true }, _count: true }),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.variant.findMany({ where: { stock: { lte: 2 }, product: { active: true } }, include: { product: { select: { name: true, colorName: true, slug: true } } }, orderBy: { stock: "asc" }, take: 10 }),
    prisma.order.findMany({ where: { ...valid, createdAt: { gte: from14 } }, select: { total: true, createdAt: true } }),
    prisma.user.count(),
    prisma.teamOrder.count({ where: { status: "recibido" } }),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(from14.getTime() + i * 86400000);
    const total = last14.filter((o) => o.createdAt.toDateString() === d.toDateString()).reduce((a, o) => a + o.total, 0);
    return { d, total };
  });
  const max = Math.max(1, ...days.map((d) => d.total));

  return (
    <div>
      <h1 className="display text-5xl">Resumen</h1>
      <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label="Ventas de hoy" value={formatCOP(today._sum.total ?? 0)} sub={`${today._count} pedidos`} />
        <Kpi label="Ventas del mes" value={formatCOP(month._sum.total ?? 0)} sub={`${month._count} pedidos`} />
        <Kpi label="Ticket promedio" value={formatCOP(Math.round(all._avg.total ?? 0))} sub={`${all._count} pedidos en total`} />
        <Kpi label="Clientes" value={String(users)} sub={`${teams} pedidos de club por revisar`} />
      </div>

      <section className="mt-8 rounded-[24px] border border-line bg-night-2 p-6" aria-labelledby="chart-title">
        <h2 id="chart-title" className="font-semibold">
          Ventas de los últimos 14 días
        </h2>
        <div className="mt-6 flex h-48 items-end gap-1.5" role="img" aria-label={`Ventas diarias; máximo ${formatCOP(max)}`}>
          {days.map(({ d, total }) => (
            <div key={d.toISOString()} className="group relative flex h-full flex-1 flex-col justify-end">
              <div className="rounded-t-md bg-pitch-2 transition-colors group-hover:bg-gold" style={{ height: `${Math.max(2, (total / max) * 100)}%` }} />
              <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-night px-2 py-1 text-xs group-hover:block">{formatCOP(total)}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-mute">
          <span>{days[0].d.toLocaleDateString("es-CO", { day: "numeric", month: "short" })}</span>
          <span>Hoy</span>
        </div>
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <section className="rounded-[24px] border border-line p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Últimos pedidos</h2>
            <Link href="/admin/pedidos" className="link text-sm text-gold">
              Ver todos
            </Link>
          </div>
          <ul className="mt-4 divide-y divide-line text-sm">
            {recent.length === 0 && <li className="py-3 text-mute">Aún no hay pedidos.</li>}
            {recent.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <Link href={`/pedido/${o.number}`} className="font-semibold hover:underline">
                    {o.number}
                  </Link>
                  <span className="block text-mute">
                    {o.name} · {formatDateTime(o.createdAt)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block tabular-nums">{formatCOP(o.total)}</span>
                  <span className="text-xs text-gold">{STATUS_LABEL[o.status]}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-[24px] border border-line p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Stock bajo (2 o menos)</h2>
            <Link href="/admin/productos" className="link text-sm text-gold">
              Reponer
            </Link>
          </div>
          <ul className="mt-4 divide-y divide-line text-sm">
            {lowStock.map((v) => (
              <li key={v.id} className="flex items-center justify-between py-3">
                <span>
                  {v.product.name} <span className="text-mute">· {v.product.colorName} · Talla {v.size}</span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${v.stock === 0 ? "bg-burgundy text-chalk" : "bg-gold/15 text-gold"}`}>{v.stock === 0 ? "Agotado" : `${v.stock} u.`}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-night-2 p-5">
      <p className="text-sm text-chalk-2">{label}</p>
      <p className="display mt-1 text-4xl tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-mute">{sub}</p>
    </div>
  );
}
