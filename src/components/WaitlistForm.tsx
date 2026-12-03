"use client";
import { useState } from "react";
import { postJSON } from "@/lib/request";
import Btn from "./Btn";

export default function WaitlistForm({ dropId }: { dropId: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ ok?: number; error?: string; sending?: boolean }>({});
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ sending: true });
    const r = await postJSON("/api/waitlist", { dropId, email });
    const d = r.data;
    setState(r.ok ? { ok: d.position } : { error: d.fields?.email ?? d.error });
  }
  if (state.ok)
    return (
      <p className="mt-6 rounded-2xl border border-gold/50 bg-gold/10 p-4 text-chalk" role="status">
        Estás en la lista, puesto #{state.ok}. Guardamos {email}: quienes están en la lista compran una hora antes que el resto.
      </p>
    );
  return (
    <form onSubmit={submit} className="mt-6 max-w-md" noValidate>
      <label htmlFor={`wl-${dropId}`} className="label">
        Tu correo
      </label>
      <div className="mt-2 flex gap-2">
        <input id={`wl-${dropId}`} type="email" className="input flex-1" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" aria-invalid={!!state.error} />
        <Btn className="btn btn-gold" pending={state.sending} pendingLabel="Anotándote…">
          Entrar a la lista
        </Btn>
      </div>
      {state.error && <p className="field-error mt-2">{state.error}</p>}
    </form>
  );
}
