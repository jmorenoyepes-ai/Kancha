// Álbum KANCHA: 18 cromos en 3 páginas. Completar una página desbloquea un cupón.
export type StickerDef = {
  code: string;
  page: string;
  title: string;
  line: string;
  rarity: "común" | "rara" | "dorada";
  glyph: string; // símbolo dibujado en el cromo
  hue: string;
};

export const ALBUM_PAGES = [
  { id: "cancha", title: "La cancha", reward: 10 },
  { id: "jugadas", title: "Las jugadas", reward: 12 },
  { id: "objetos", title: "Los objetos", reward: 15 },
] as const;

export const STICKERS: StickerDef[] = [
  { code: "C01", page: "cancha", title: "El potrero", line: "Arcos de piedra, cancha de tierra", rarity: "común", glyph: "◫", hue: "#1d6b3c" },
  { code: "C02", page: "cancha", title: "La medialuna", line: "Donde se cobran los tiros libres de la vida", rarity: "común", glyph: "◠", hue: "#1d6b3c" },
  { code: "C03", page: "cancha", title: "Los reflectores", line: "Partido de las 9 de la noche", rarity: "rara", glyph: "✦", hue: "#e3b04b" },
  { code: "C04", page: "cancha", title: "La tribuna", line: "Cien gargantas y un bombo", rarity: "común", glyph: "≋", hue: "#7a1f2b" },
  { code: "C05", page: "cancha", title: "El banco", line: "Esperando el llamado", rarity: "común", glyph: "▭", hue: "#3a3f3c" },
  { code: "C06", page: "cancha", title: "El círculo central", line: "Todo empieza aquí", rarity: "dorada", glyph: "◎", hue: "#e3b04b" },
  { code: "J01", page: "jugadas", title: "La chilena", line: "De espaldas al arco", rarity: "dorada", glyph: "↺", hue: "#e3b04b" },
  { code: "J02", page: "jugadas", title: "El túnel", line: "Entre las piernas, sin pedir permiso", rarity: "común", glyph: "∩", hue: "#1d6b3c" },
  { code: "J03", page: "jugadas", title: "El sombrero", line: "Por encima de la cabeza", rarity: "rara", glyph: "⌒", hue: "#7a1f2b" },
  { code: "J04", page: "jugadas", title: "La atajada", line: "Vuelo al ángulo", rarity: "común", glyph: "✋", hue: "#e8622c" },
  { code: "J05", page: "jugadas", title: "El taquito", line: "Con el talón y sin mirar", rarity: "común", glyph: "⤺", hue: "#1c3a6e" },
  { code: "J06", page: "jugadas", title: "El gol olímpico", line: "Directo desde el córner", rarity: "rara", glyph: "⟳", hue: "#1d6b3c" },
  { code: "O01", page: "objetos", title: "El balón cosido", line: "Pentágonos negros", rarity: "común", glyph: "⬢", hue: "#151515" },
  { code: "O02", page: "objetos", title: "El guayo de cuero", line: "Betún los sábados", rarity: "común", glyph: "⌐", hue: "#5a3a22" },
  { code: "O03", page: "objetos", title: "El silbato", line: "Final del partido", rarity: "rara", glyph: "◉", hue: "#e3b04b" },
  { code: "O04", page: "objetos", title: "La cinta de capitán", line: "En el brazo izquierdo", rarity: "común", glyph: "C", hue: "#7a1f2b" },
  { code: "O05", page: "objetos", title: "La camiseta 10", line: "La que todos querían", rarity: "dorada", glyph: "10", hue: "#e3b04b" },
  { code: "O06", page: "objetos", title: "Los guantes", line: "Remendados con cinta", rarity: "común", glyph: "✊", hue: "#e8622c" },
];

const WEIGHT = { común: 6, rara: 3, dorada: 1 } as const;

export function drawStickers(n: number, rand: () => number = Math.random): StickerDef[] {
  const pool = STICKERS.flatMap((s) => Array(WEIGHT[s.rarity]).fill(s) as StickerDef[]);
  return Array.from({ length: n }, () => pool[Math.floor(rand() * pool.length)]);
}
