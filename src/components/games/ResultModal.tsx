"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import type { FinishResult } from "./useGameSession";
import { STICKERS } from "@/data/album";
import Sticker from "../Sticker";
import { inApp, toApp } from "@/lib/embed";

export default function ResultModal({
  open,
  title,
  score,
  unit,
  goal,
  result,
  onRetry,
  headline,
  hint,
}: {
  /** titular en lugar de "puntaje + unidad" (la tanda muestra el marcador) */
  headline?: string;
  /** texto en lugar de "la meta es…" cuando no hay cupón */
  hint?: string;
  open: boolean;
  title: string;
  score: number;
  unit: string;
  goal: number;
  result: FinishResult | null;
  onRetry: () => void;
}) {
  const sticker = result?.sticker ? STICKERS.find((s) => s.code === result.sticker) : null;
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[85] flex items-center justify-center bg-night/80 p-5 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="res-title"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: "spring", duration: 0.45, bounce: 0.2 }}
            className="w-full max-w-md rounded-[28px] border border-line bg-night-2 p-7 text-center"
          >
            <p className="eyebrow">{title}</p>
            <h2 id="res-title" className="display mt-2 text-[2.6rem] sm:text-6xl">
              {headline ?? `${score} ${unit}`}
            </h2>
            {result?.coupon ? (
              <div className="mt-6 rounded-2xl border-2 border-dashed border-gold p-5">
                <p className="text-sm text-chalk-2">Ganaste un cupón de {result.coupon.percent}% (compras desde $100.000, 7 días)</p>
                <button
                  className="display mt-2 text-4xl tracking-wider text-gold"
                  onClick={() => {
                    navigator.clipboard?.writeText(result.coupon!.code);
                    toast.success("Código copiado");
                  }}
                  aria-label={`Copiar código ${result.coupon.code}`}
                >
                  {result.coupon.code}
                </button>
                <p className="text-xs text-mute">Toca el código para copiarlo. También queda guardado en tu cuenta.</p>
              </div>
            ) : result?.reason === "login" ? (
              <div className="mt-6 rounded-2xl bg-night p-5 text-sm text-chalk-2">
                ¡Lograste la meta! Pero los cupones solo se entregan a cuentas registradas.{" "}
                {inApp() ? (
                  <button className="link font-semibold text-gold" onClick={() => toApp({ type: "login" })}>
                    Inicia sesión en la app
                  </button>
                ) : (
                  <Link href="/cuenta/registro?volver=/juegos" className="link font-semibold text-gold">
                    Crea tu cuenta
                  </Link>
                )}{" "}
                y vuelve a jugar.
              </div>
            ) : result?.reason === "cooldown" ? (
              <p className="mt-6 rounded-2xl bg-night p-5 text-sm text-chalk-2">Ya ganaste un cupón en este juego en las últimas 24 horas. Vuelve mañana por otro.</p>
            ) : result?.error ? (
              <p className="mt-6 text-sm text-[#f08a84]">{result.error}</p>
            ) : hint ? (
              <p className="mt-4 text-chalk-2">{hint}</p>
            ) : (
              <p className="mt-4 text-chalk-2">
                La meta es {goal} {unit}. {score >= goal / 2 ? "Estuviste cerca." : "Sigue intentando."}
              </p>
            )}
            {sticker && (
              <div className="mx-auto mt-6 w-28">
                <p className="mb-2 text-xs text-gold">+1 cromo para tu álbum</p>
                <Sticker s={sticker} />
              </div>
            )}
            <div className="mt-7 flex gap-2">
              <button className="btn btn-primary flex-1" onClick={onRetry} autoFocus>
                Jugar otra vez
              </button>
              {inApp() ? (
                <button className="btn btn-ghost" onClick={() => toApp({ type: "close" })}>
                  Salir
                </button>
              ) : (
                <Link href="/juegos" className="btn btn-ghost">
                  Salir
                </Link>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
