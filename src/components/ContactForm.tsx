"use client";
import { useState } from "react";

const TOPICS = ["Un pedido", "Cambio o devolución", "Pedido de club", "Personalización", "Otro"];

export default function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", topic: TOPICS[0], message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const r = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    const d = await r.json();
    if (!r.ok) {
      setErrors(d.fields ?? {});
      setState("idle");
      return;
    }
    setState("sent");
  }

  if (state === "sent")
    return (
      <div className="rounded-[28px] border border-line bg-night-2 p-8" role="status">
        <p className="display text-4xl">Mensaje recibido</p>
        <p className="mt-2 text-chalk-2">Te respondemos a {f.email} en menos de un día hábil.</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="space-y-4 rounded-[28px] border border-line bg-night-2 p-6 md:p-8" noValidate>
      {(
        [
          ["name", "Nombre", "text"],
          ["email", "Correo", "email"],
        ] as const
      ).map(([k, l, t]) => (
        <div className="field" key={k}>
          <label htmlFor={`ct-${k}`}>{l}</label>
          <input id={`ct-${k}`} type={t} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-invalid={!!errors[k]} />
          {errors[k] && <p className="field-error">{errors[k]}</p>}
        </div>
      ))}
      <div className="field">
        <label htmlFor="ct-topic">Tema</label>
        <select id="ct-topic" className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
          {TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="ct-msg">Mensaje</label>
        <textarea id="ct-msg" className="input" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} aria-invalid={!!errors.message} />
        {errors.message && <p className="field-error">{errors.message}</p>}
      </div>
      <button className="btn btn-primary" disabled={state === "sending"}>
        {state === "sending" ? "Enviando…" : "Enviar mensaje"}
      </button>
    </form>
  );
}
