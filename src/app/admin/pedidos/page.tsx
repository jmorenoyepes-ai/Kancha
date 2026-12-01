import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { formatCOP, formatDateTime, STATUS_LABEL } from "@/lib/format";
import StatusSelect from "@/components/admin/StatusSelect";

export default async function Orders({ searchParams }: { searchParams: Promise<{ estado?: string; q?: string }> }) {
  const { estado, q } = await searchParams;
  const orders = await prisma.order.findMany({
    where: {
      ...(estado ? { status: estado as OrderStatus } : {}),
      ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { items: true },
  });
  return (
    <div>
      <h1 className="display text-5xl">Pedidos</h1>
      <form className="mt-6 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Número, correo o nombre" className="input max-w-xs" aria-label="Buscar pedido" />
        <select name="estado" defaultValue={estado ?? ""} className="input max-w-[200px]" aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button className="btn btn-ghost">Filtrar</button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-[20px] border border-line">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-night-2 text-left text-chalk-2">
            <tr>
              <th className="p-4">Pedido</th>
              <th className="p-4">Cliente</th>
              <th className="p-4">Ciudad</th>
              <th className="p-4">Pago</th>
              <th className="p-4 text-right">Total</th>
              <th className="p-4">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-mute">
                  No hay pedidos con esos filtros.
                </td>
              </tr>
            )}
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-night-2/60">
                <td className="p-4">
                  <Link href={`/pedido/${o.number}`} className="font-semibold hover:underline">
                    {o.number}
                  </Link>
                  <span className="block text-xs text-mute">
                    {formatDateTime(o.createdAt)} · {o.items.reduce((a, i) => a + i.qty, 0)} u.
                  </span>
                </td>
                <td className="p-4">
                  {o.name}
                  <span className="block text-xs text-mute">{o.email}</span>
                </td>
                <td className="p-4">{o.city}</td>
                <td className="max-w-[200px] truncate p-4 text-chalk-2" title={o.paymentDetail ?? ""}>
                  {o.paymentDetail}
                </td>
                <td className="p-4 text-right tabular-nums">
                  {formatCOP(o.total)}
                  {o.couponCode && <span className="block text-xs text-gold">{o.couponCode}</span>}
                </td>
                <td className="p-4">
                  <StatusSelect id={o.id} status={o.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
