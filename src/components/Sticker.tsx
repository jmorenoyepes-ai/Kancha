import type { StickerDef } from "@/data/album";

export default function Sticker({ s, missing = false, count = 0 }: { s: StickerDef; missing?: boolean; count?: number }) {
  if (missing)
    return (
      <div className="flex aspect-[3/4] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-night-2 text-center">
        <span className="display text-3xl text-line">{s.code}</span>
        <span className="mt-1 px-2 text-xs text-mute">{s.title}</span>
      </div>
    );
  return (
    <div className="group relative aspect-[3/4] overflow-hidden rounded-2xl border-[5px] border-chalk bg-night-3 shadow-xl">
      <div className="absolute inset-0" style={{ background: `radial-gradient(90% 70% at 50% 35%, ${s.hue}bb, #0c1912)` }} />
      <span className="display absolute inset-0 flex items-center justify-center pb-6 text-[2.3rem] sm:text-5xl text-chalk/90">{s.glyph}</span>
      <span className="absolute inset-x-0 bottom-0 bg-chalk px-1.5 py-1 text-center">
        <span className="display block truncate text-xs text-night sm:text-sm">{s.title}</span>
      </span>
      <span className="absolute left-1.5 top-1.5 rounded-full bg-night/70 px-1.5 py-0.5 text-[9px] font-bold uppercase text-gold">{s.code}</span>
      {s.rarity !== "común" && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-gold px-1.5 py-0.5 text-[9px] font-bold uppercase text-night">{s.rarity}</span>
      )}
      {count > 1 && <span className="absolute bottom-8 right-1.5 rounded-full bg-burgundy-2 px-1.5 text-[10px] font-bold">x{count}</span>}
      {s.rarity === "dorada" && (
        <span
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,230,160,0.4)_50%,transparent_70%)] bg-[length:250%_100%] bg-[position:100%_0] transition-[background-position] duration-700 group-hover:bg-[position:-50%_0]"
        />
      )}
    </div>
  );
}
