"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Stars } from "./ProductBuy";
import { formatDate } from "@/lib/format";

type R = { id: string; rating: number; title: string; body: string; name: string; date: string };

export default function Reviews({ productId, reviews, canReview, logged }: { productId: string; reviews: R[]; canReview: boolean; logged: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    const r = await fetch("/api/reviews", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ productId, rating, title, body }) });
    const d = await r.json();
    setSending(false);
    if (!r.ok) {
      setErrors(d.fields ?? {});
      toast.error(d.error);
      return;
    }
    toast.success("Gracias por tu opinión.");
    setOpen(false);
    router.refresh();
  }

  return (
    <section id="opiniones" className="wrap scroll-mt-24 border-t border-line py-20" aria-labelledby="rev-title">
      <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 id="rev-title" className="display text-[2.3rem] sm:text-5xl">
            Opiniones
          </h2>
          {reviews.length > 0 ? (
            <div className="mt-4 flex items-center gap-3">
              <span className="display text-[2.6rem] sm:text-6xl">{avg.toFixed(1)}</span>
              <span>
                <Stars value={avg} size={18} />
                <span className="block text-sm text-mute">{reviews.length} opiniones de compradores verificados</span>
              </span>
            </div>
          ) : (
            <p className="mt-4 text-chalk-2">Todavía nadie ha opinado sobre este producto. Solo pueden opinar quienes lo compraron.</p>
          )}
          {canReview ? (
            <button className="btn btn-ghost mt-6" onClick={() => setOpen((v) => !v)}>
              {open ? "Cancelar" : "Escribir mi opinión"}
            </button>
          ) : !logged ? (
            <p className="mt-6 text-sm text-mute">¿Compraste este producto? Ingresa a tu cuenta para opinar.</p>
          ) : null}
        </div>
        <div>
          {open && (
            <form onSubmit={submit} className="mb-10 space-y-4 rounded-2xl border border-line p-6" noValidate>
              <fieldset>
                <legend className="label">Calificación</legend>
                <div className="mt-2 flex gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} estrellas`} aria-pressed={rating === i} className="flex size-11 items-center justify-center">
                      <svg width="28" height="28" viewBox="0 0 20 20" aria-hidden>
                        <path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" fill={i <= rating ? "#8fd64a" : "#22362a"} />
                      </svg>
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="field">
                <label htmlFor="rt">Título</label>
                <input id="rt" className="input" value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!errors.title} />
                {errors.title && <p className="field-error">{errors.title}</p>}
              </div>
              <div className="field">
                <label htmlFor="rb">Tu opinión</label>
                <textarea id="rb" className="input" value={body} onChange={(e) => setBody(e.target.value)} aria-invalid={!!errors.body} />
                {errors.body && <p className="field-error">{errors.body}</p>}
              </div>
              <button className="btn btn-primary" disabled={sending}>
                {sending ? "Enviando…" : "Publicar opinión"}
              </button>
            </form>
          )}
          <ul className="divide-y divide-line">
            {reviews.map((r) => (
              <li key={r.id} className="py-6">
                <div className="flex items-center justify-between gap-4">
                  <Stars value={r.rating} />
                  <span className="text-sm text-mute">{formatDate(r.date)}</span>
                </div>
                <p className="mt-2 font-semibold">{r.title}</p>
                <p className="mt-1 text-chalk-2">{r.body}</p>
                <p className="mt-2 text-sm text-mute">{r.name} · Compra verificada</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
