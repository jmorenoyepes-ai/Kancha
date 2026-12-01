"use client";
import { useState } from "react";
import { toast } from "sonner";
import { sfx } from "@/lib/sound";

export default function ClaimPage({ page, ready, existing }: { page: string; ready: boolean; existing: { code: string; percent: number } | null }) {
  const [coupon, setCoupon] = useState(existing);
  const [sending, setSending] = useState(false);
  if (coupon)
    return (
      <button
        className="rounded-2xl border-2 border-dashed border-gold px-4 py-2 text-left"
        onClick={() => {
          navigator.clipboard?.writeText(coupon.code);
          toast.success("Código copiado");
        }}
      >
        <span className="display block text-2xl tracking-wide text-gold">{coupon.code}</span>
        <span className="text-xs text-chalk-2">{coupon.percent}% · toca para copiar</span>
      </button>
    );
  return (
    <button
      className="btn btn-gold"
      disabled={!ready || sending}
      onClick={async () => {
        setSending(true);
        const r = await fetch("/api/album", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ page }) });
        const d = await r.json();
        setSending(false);
        if (!r.ok) return toast.error(d.error);
        sfx.roar();
        setCoupon({ code: d.code, percent: d.percent });
      }}
    >
      {ready ? "Reclamar descuento" : "Página incompleta"}
    </button>
  );
}
