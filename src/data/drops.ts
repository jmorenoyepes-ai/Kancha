// Lanzamientos. `daysFromSeed` se convierte en fecha al sembrar la base.
export const DROPS = [
  {
    slug: "origen-eclipse",
    name: "Origen Élite FG Eclipse",
    tagline: "Edición de 300 pares",
    description:
      "El guayo de la línea Origen en negro mate con suela dorada. 300 pares numerados por dentro de la lengüeta, uno por comprador.",
    model: "boot",
    config: { kind: "boot", upper: "#0c0f0d", sole: "#e3b04b", accent: "#e3b04b", laces: "#0c0f0d", stripe: "bolt" },
    price: 799900,
    daysFromSeed: 6,
    units: 300,
  },
  {
    slug: "clasico-70-tierra-1950",
    name: "Tierra 1950",
    tagline: "Reedición de la primera camiseta de liga",
    description:
      "Algodón crudo, cordón en el cuello y el escudo cosido a mano. La camiseta de los primeros torneos profesionales, hecha como entonces.",
    model: "jersey",
    config: { base: "#efe4cf", secondary: "#5a3a22", accent: "#7a1f2b", pattern: "solid", collar: "polo", retro: true, sleeves: "long" },
    price: 289900,
    daysFromSeed: 14,
    units: 1950,
  },
  {
    slug: "balon-final-26",
    name: "Balón de la Final 26",
    tagline: "El balón de la final del torneo KANCHA",
    description: "Paneles dorados termosellados y la fecha de la final grabada. Sale a la venta el día del partido.",
    model: "ball",
    config: { kind: "soccer", primary: "#f4f1ea", secondary: "#c8952f", seam: "#b9a77d" },
    price: 299900,
    daysFromSeed: 25,
    units: 500,
  },
];
