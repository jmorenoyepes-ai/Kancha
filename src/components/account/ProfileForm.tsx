"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import Btn from "../Btn";

async function post(body: object) {
  try {
    const r = await fetch("/api/account", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return { ok: r.ok, data: await r.json() };
  } catch {
    return { ok: false, data: { error: "Sin conexión. Inténtalo de nuevo." } };
  }
}

export default function ProfileForm({ user }: { user: { name: string; phone: string; city: string } }) {
  const router = useRouter();
  const [f, setF] = useState(user);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"" | "profile" | "password">("");

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy("profile");
    const r = await post({ action: "profile", ...f });
    setBusy("");
    setErrors(r.data.fields ?? {});
    if (!r.ok) return toast.error(r.data.error);
    toast.success("Datos actualizados");
    router.refresh();
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy("password");
    const r = await post({ action: "password", ...pw });
    setBusy("");
    setErrors(r.data.fields ?? {});
    if (!r.ok) return toast.error(r.data.error);
    setPw({ current: "", next: "" });
    toast.success("Contraseña cambiada");
  }

  return (
    <div className="mt-10 space-y-8">
      <form onSubmit={saveProfile} className="space-y-4 rounded-[24px] border border-line bg-night-2 p-6" noValidate>
        <h2 className="display text-3xl">Datos personales</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2">
            <label htmlFor="pf-name">Nombre</label>
            <input id="pf-name" className="input" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name} />
            {errors.name && <p className="field-error">{errors.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="pf-phone">Celular</label>
            <input
              id="pf-phone"
              className="input"
              type="tel"
              inputMode="numeric"
              placeholder="3001234567"
              value={f.phone}
              onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
              aria-invalid={!!errors.phone}
            />
            {errors.phone && <p className="field-error">{errors.phone}</p>}
          </div>
          <div className="field">
            <label htmlFor="pf-city">Ciudad</label>
            <input id="pf-city" className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
          </div>
        </div>
        <p className="text-xs text-mute">Usamos el celular y la ciudad para llenar el checkout más rápido.</p>
        <Btn className="btn btn-primary" pending={busy === "profile"} pendingLabel="Guardando…">
          Guardar datos
        </Btn>
      </form>

      <form onSubmit={savePassword} className="space-y-4 rounded-[24px] border border-line bg-night-2 p-6" noValidate>
        <h2 className="display text-3xl">Contraseña</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <label htmlFor="pw-current">Contraseña actual</label>
            <input id="pw-current" type="password" autoComplete="current-password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} aria-invalid={!!errors.current} />
            {errors.current && <p className="field-error">{errors.current}</p>}
          </div>
          <div className="field">
            <label htmlFor="pw-next">Nueva contraseña</label>
            <input id="pw-next" type="password" autoComplete="new-password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} aria-invalid={!!errors.next} />
            {errors.next && <p className="field-error">{errors.next}</p>}
          </div>
        </div>
        <Btn className="btn btn-ghost" pending={busy === "password"} disabled={!pw.current || !pw.next} pendingLabel="Cambiando contraseña…">
          Cambiar contraseña
        </Btn>
      </form>
    </div>
  );
}
