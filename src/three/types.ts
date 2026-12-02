export type JerseyPattern =
  | "solid"
  | "stripes"
  | "hoops"
  | "sash"
  | "halves"
  | "pinstripe"
  | "chevron"
  | "fade";

export type JerseyConfig = {
  base: string;
  secondary: string;
  accent: string;
  /** color de nombre, número y escudo; si no se define se elige uno legible automáticamente */
  printColor?: string;
  pattern: JerseyPattern;
  collar: "v" | "round" | "polo";
  name?: string;
  number?: string;
  retro?: boolean;
  sleeves?: "short" | "long";
  /** tipografía de nombre y número: moderna (bloque), clásica (con serifa, itálica) o con contorno (hueca) */
  numberStyle?: "modern" | "classic" | "outline";
};

export type BootConfig = {
  /** boot: guayo de tacos · turf: sintética · sneaker: tenis bajo (running, microfútbol) · high: bota de baloncesto */
  kind: "boot" | "sneaker" | "turf" | "high";
  upper: string;
  sole: string;
  accent: string;
  laces: string;
  stripe: "triple" | "wave" | "bolt" | "none";
};

export type BallConfig = {
  kind: "soccer" | "basket" | "volley" | "futsal";
  primary: string;
  secondary: string;
  seam?: string;
};

export type GloveConfig = { palm: string; back: string; accent: string };
export type SockConfig = { base: string; stripe: string };
export type ShinguardConfig = { base: string; accent: string };
export type ShortsConfig = { base: string; stripe: string; number?: string };
export type BottleConfig = { body: string; cap: string };
export type BagConfig = { body: string; accent: string };

export type ModelSpec =
  | { model: "jersey"; config: JerseyConfig }
  | { model: "boot"; config: BootConfig }
  | { model: "sneaker"; config: BootConfig }
  | { model: "ball"; config: BallConfig }
  | { model: "glove"; config: GloveConfig }
  | { model: "sock"; config: SockConfig }
  | { model: "shinguard"; config: ShinguardConfig }
  | { model: "shorts"; config: ShortsConfig }
  | { model: "bottle"; config: BottleConfig }
  | { model: "bag"; config: BagConfig };

export type ModelKind = ModelSpec["model"];
