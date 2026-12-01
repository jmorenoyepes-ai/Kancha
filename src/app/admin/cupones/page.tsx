import { prisma } from "@/lib/prisma";
import { formatCOP, formatDate } from "@/lib/format";
import CouponForm, { CouponToggle } from "@/components/admin/CouponForm";

export default async function Coupons() {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" }, include: { user: { select: { email: true } } }, take: 200 });
  return (
    <div>
      <h1 className="display text-5xl">Cupones</h1>
      <CouponForm />
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-line">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-night-2 text-left text-chalk-2">
            <tr>
              <th className="p-4">Código</th>
              <th className="p-4">Descuento</th>
              <th className="p-4">Origen</th>
              <th className="p-4">Usos</th>
              <th className="p-4">Vence</th>
              <th className="p-4">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="p-4 font-semibold tracking-wide">
                  {c.code}
                  {c.user && <span className="block text-xs font-normal text-mute">{c.user.email}</span>}
                </td>
                <td className="p-4">
                  {c.percent ? `${c.percent}%` : formatCOP(c.amount ?? 0)}
                  {c.minTotal > 0 && <span className="block text-xs text-mute">Desde {formatCOP(c.minTotal)}</span>}
                </td>
                <td className="p-4 capitalize">{c.source}</td>
                <td className="p-4 tabular-nums">
                  {c.uses}
                  {c.maxUses !== null ? ` / ${c.maxUses}` : ""}
                </td>
                <td className="p-4">{c.expiresAt ? formatDate(c.expiresAt) : "—"}</td>
                <td className="p-4">
                  <CouponToggle id={c.id} active={c.active} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
