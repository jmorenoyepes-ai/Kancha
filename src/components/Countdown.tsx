"use client";
import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export default function Countdown({ to, compact = false }: { to: string; compact?: boolean }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const p = parts(now === null ? 0 : target - now);
  const cells: [number, string][] = [
    [p.d, "días"],
    [p.h, "horas"],
    [p.m, "min"],
    [p.s, "seg"],
  ];
  if (now !== null && target <= now) return <p className="display text-3xl text-gold">Ya está a la venta</p>;
  return (
    <div className={`flex ${compact ? "gap-2" : "gap-3"}`} role="timer" aria-label={`Faltan ${p.d} días, ${p.h} horas y ${p.m} minutos`}>
      {cells.map(([v, l]) => (
        <div key={l} className={`flex flex-col items-center rounded-2xl border border-line bg-night-2 ${compact ? "min-w-14 px-2 py-2" : "min-w-[4.5rem] px-3 py-3"}`}>
          <span className={`display tabular-nums ${compact ? "text-3xl" : "text-5xl"}`} suppressHydrationWarning>
            {now === null ? "--" : String(v).padStart(2, "0")}
          </span>
          <span className="text-[11px] uppercase tracking-wider text-mute">{l}</span>
        </div>
      ))}
    </div>
  );
}
