// Verifica que cada producto, drop y vitrina tenga su imagen pre-renderizada
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { renderKey } from "../src/three/renderKey.ts";
import { CATEGORY_TILES, GAME_ART } from "../src/data/showcase.ts";

const p = new PrismaClient();
const [products, drops] = await Promise.all([p.product.findMany(), p.drop.findMany()]);
const items = [
  ...products.map((x) => [x.slug, x.model, x.config] as const),
  ...drops.map((x) => ["drop " + x.slug, x.model, x.config] as const),
  ...CATEGORY_TILES.map((x) => ["vitrina " + x.label, x.model, x.config] as const),
  ...Object.entries(GAME_ART).map(([k, x]) => ["juego " + k, x.model, x.config] as const),
];
const missing = items.filter(([, m, c]) => !existsSync(`public/renders/${renderKey(m, c)}.webp`));
console.log(`${items.length - missing.length}/${items.length} con imagen`);
missing.forEach(([n]) => console.log("  falta:", n));
await p.$disconnect();
