import * as THREE from "three";

export function makeCanvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  return { c, ctx };
}

export function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

/** Aclara (amt>0) u oscurece (amt<0) un color hex */
export function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return "#" + c.getHexString();
}

export function luminance(hex: string) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

export function contrastInk(hex: string, light = "#f6f1e6", dark = "#111614") {
  return luminance(hex) > 0.45 ? dark : light;
}

/** Familia tipográfica cargada por next/font (lee la variable CSS) */
export function fontFamily(varName: "--font-display" | "--font-serif" | "--font-sans") {
  if (typeof document === "undefined") return "sans-serif";
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName.replace("--font-", "--nf-")).trim();
  return v || "Impact, sans-serif";
}

let fontsPromise: Promise<void> | null = null;
export function ensureFonts() {
  if (typeof document === "undefined") return Promise.resolve();
  if (!fontsPromise) {
    const fam = fontFamily("--font-display");
    const serif = fontFamily("--font-serif");
    fontsPromise = Promise.all([
      document.fonts.load(`800 100px ${fam}`),
      document.fonts.load(`900 100px ${fam}`),
      document.fonts.load(`italic 400 100px ${serif}`),
    ])
      .then(() => undefined)
      .catch(() => undefined);
  }
  return fontsPromise;
}

export function canvasTexture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Ruido de tejido muy sutil sobre un canvas ya pintado */
export function knit(ctx: CanvasRenderingContext2D, S: number, strength = 10) {
  const img = ctx.getImageData(0, 0, S, S);
  const d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      if (d[i + 3] === 0) continue;
      const n = ((x % 4 < 2 ? 1 : -1) * ((y >> 1) % 2 ? 1 : -1)) * (strength * 0.35) + (Math.random() - 0.5) * strength;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** El escudo de KANCHA: círculo con K */
export function drawCrest(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fg: string, bg: string) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = r * 0.12;
  ctx.strokeStyle = fg;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
  ctx.lineWidth = r * 0.04;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = `900 ${r * 1.15}px ${fontFamily("--font-display")}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("K", x, y + r * 0.06);
  ctx.restore();
}
