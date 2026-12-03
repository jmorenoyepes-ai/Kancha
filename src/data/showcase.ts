// Imágenes de vitrina que no son productos del catálogo (home y juegos).
// Viven aquí para poder pre-renderizarlas junto con el catálogo.

export const CATEGORY_TILES = [
  { href: "/tienda?categoria=camisetas", label: "Camisetas", model: "jersey", config: { base: "#7a1f2b", secondary: "#f2e8d5", accent: "#e3b04b", pattern: "solid", collar: "polo", retro: true } },
  { href: "/tienda?categoria=botines", label: "Guayos", model: "boot", config: { kind: "boot", upper: "#121614", sole: "#d7ff3a", accent: "#d7ff3a", laces: "#121614", stripe: "bolt" } },
  { href: "/tienda?categoria=balones", label: "Balones", model: "ball", config: { kind: "soccer", primary: "#f4f1ea", secondary: "#1d6b3c", seam: "#c9c1ad" } },
  { href: "/tienda?categoria=guantes", label: "Guantes", model: "glove", config: { palm: "#e9e4d8", back: "#e8622c", accent: "#111614" } },
];

export const GAME_ART = {
  penaltis: { model: "ball", config: { kind: "soccer", primary: "#d7ff3a", secondary: "#111614", seam: "#9cba1f" } },
  portero: { model: "glove", config: { palm: "#d7ff3a", back: "#111614", accent: "#d7ff3a" } },
  tanda: { model: "ball", config: { kind: "soccer", primary: "#f4f1ea", secondary: "#e3b04b", seam: "#c9a24a" } },
} as const;
