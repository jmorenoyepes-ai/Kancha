"use client";
import { useState } from "react";
import { useAdmin } from "./useAdmin";
import Btn from "../Btn";

export default function CouponForm() {
  const { act, pending } = useAdmin();
  const [f, setF] = useState({ code: "", type: "percent", value: "10", minTotal: "0", maxUses: "", days: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const d = await act(
      {
        action: "coupon.create",
        code: f.code,
        ...(f.type === "percent" ? { percent: +f.value } : { amount: +f.value }),
        minTotal: +f.minTotal || 0,
        maxUses: f.maxUses ? +f.maxUses : null,
        expiresInDays: f.days ? +f.days : null,
      },
      "Cupón creado",
    );
    if (d?.fields) setErrors(d.fields);
    else if (d?.ok) {
      setF({ ...f, code: "" });
      setErrors({});
    }
  }
  return (
    <form onSubmit={submit} className="mt-6 grid items-end gap-3 rounded-[20px] border border-line p-5 sm:grid-cols-2 lg:grid-cols-7" noValidate>
      <div className="field lg:col-span-2">
        <label htmlFor="cp-code">Código</label>
        <input id="cp-code" className="input uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="FINDEAÑO" aria-invalid={!!errors.code} />
        {errors.code && <p className="field-error">{errors.code}</p>}
      </div>
      <div className="field">
        <label htmlFor="cp-type">Tipo</label>
        <select id="cp-type" className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
          <option value="percent">Porcentaje</option>
          <option value="amount">Monto fijo</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="cp-val">{f.type === "percent" ? "%" : "COP"}</label>
        <input id="cp-val" className="input" inputMode="numeric" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value.replace(/\D/g, "") })} />
      </div>
      <div className="field">
        <label htmlFor="cp-min">Compra mínima</label>
        <input id="cp-min" className="input" inputMode="numeric" value={f.minTotal} onChange={(e) => setF({ ...f, minTotal: e.target.value.replace(/\D/g, "") })} />
      </div>
      <div className="field">
        <label htmlFor="cp-max">Usos máximos</label>
        <input id="cp-max" className="input" inputMode="numeric" value={f.maxUses} placeholder="Ilimitado" onChange={(e) => setF({ ...f, maxUses: e.target.value.replace(/\D/g, "") })} />
      </div>
      <div className="field">
        <label htmlFor="cp-days">Vence en (días)</label>
        <input id="cp-days" className="input" inputMode="numeric" value={f.days} placeholder="Sin vencimiento" onChange={(e) => setF({ ...f, days: e.target.value.replace(/\D/g, "").slice(0, 3) })} />
      </div>
      <Btn className="btn btn-gold lg:col-span-7 lg:justify-self-start" pending={pending} disabled={!f.code} pendingLabel="Creando cupón…">
        Crear cupón
      </Btn>
    </form>
  );
}

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  const { act, pending } = useAdmin();
  return (
    <button className="chip !min-h-9" data-on={active} disabled={pending} onClick={() => act({ action: "coupon.toggle", id, active: !active })}>
      {active ? "Activo" : "Inactivo"}
    </button>
  );
}
