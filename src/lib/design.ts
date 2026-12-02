import { z } from "zod";

// Validación compartida del diseño de camiseta (personalizador individual y pedidos de club)
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color inválido.");

export const jerseyDesignSchema = z.object({
  base: hex,
  secondary: hex,
  accent: hex,
  printColor: hex.optional(),
  pattern: z.enum(["solid", "stripes", "hoops", "sash", "halves", "pinstripe", "chevron", "fade"]),
  collar: z.enum(["v", "round", "polo"]).default("v"),
  sleeves: z.enum(["short", "long"]).default("short"),
  numberStyle: z.enum(["modern", "classic", "outline"]).default("modern"),
  retro: z.boolean().default(false),
  name: z.string().max(14).optional(),
  number: z.string().regex(/^\d{0,2}$/).optional(),
  kit: z.string().max(40).optional(),
});

export type JerseyDesign = z.infer<typeof jerseyDesignSchema>;

export const PATTERN_LABEL: Record<JerseyDesign["pattern"], string> = {
  solid: "Liso",
  stripes: "Rayas",
  hoops: "Franjas",
  sash: "Banda",
  halves: "Mitades",
  pinstripe: "Líneas finas",
  chevron: "Chevrón",
  fade: "Degradé",
};
