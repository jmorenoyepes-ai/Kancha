"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import type { StickerDef } from "@/data/album";
import { sfx } from "@/lib/sound";
import Sticker from "./Sticker";

/** Sobre de cromos: se abre al tocarlo y los cromos salen en abanico */
export default function StickerReveal({ stickers }: { stickers: StickerDef[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-12 rounded-[28px] border border-gold/40 bg-[radial-gradient(80%_100%_at_50%_0%,#2a2410,#0c1912)] p-8 text-center" aria-labelledby="pack-title">
      <h2 id="pack-title" className="display text-4xl">
        Ganaste {stickers.length} cromos
      </h2>
      {!open ? (
        <>
          <p className="mt-2 text-chalk-2">Toca el sobre para abrirlo.</p>
          <button
            onClick={() => {
              setOpen(true);
              sfx.whistle();
            }}
            className="mx-auto mt-6 flex h-52 w-40 items-center justify-center rounded-2xl bg-[linear-gradient(160deg,#e3b04b,#7a1f2b)] shadow-2xl transition-transform duration-200 hover:-translate-y-1 active:scale-95"
            aria-label="Abrir sobre de cromos"
          >
            <span className="display text-3xl text-night">KANCHA</span>
          </button>
        </>
      ) : (
        <>
          <div className="mt-8 flex justify-center gap-3 sm:gap-5">
            {stickers.map((s, i) => (
              <motion.div
                key={s.code + i}
                initial={{ opacity: 0, y: 40, rotate: 0, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, rotate: (i - (stickers.length - 1) / 2) * 6, scale: 1 }}
                transition={{ type: "spring", duration: 0.7, bounce: 0.25, delay: 0.1 + i * 0.12 }}
                className="w-28 sm:w-36"
              >
                <Sticker s={s} />
              </motion.div>
            ))}
          </div>
          <Link href="/album" className="btn btn-ghost mt-8">
            Pegarlos en el álbum
          </Link>
        </>
      )}
    </section>
  );
}
