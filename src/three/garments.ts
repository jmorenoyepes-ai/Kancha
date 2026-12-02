import * as THREE from "three";
import type { GloveConfig, JerseyConfig, ShinguardConfig, ShortsConfig, SockConfig } from "./types";
import { buildInflated } from "./inflate";
import { contrastInk, drawCrest, fontFamily, knit, luminance, shade } from "./util";

type Pt = [number, number];
const toC = (S: number) => (p: Pt): Pt => [((p[0] + 1) / 2) * S, ((1 - p[1]) / 2) * S];

function polyPath(ctx: CanvasRenderingContext2D, S: number, pts: Pt[]) {
  const t = toC(S);
  // curvas suaves entre puntos medios (esquinas redondeadas)
  const P = pts.map(t);
  const n = P.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(P[n - 1], P[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const m = mid(p, P[(i + 1) % n]);
    ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  ctx.closePath();
}

const mirrorHalf = (half: Pt[]): Pt[] => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y] as Pt)];

// ───────────────────────── CAMISETA ─────────────────────────

function jerseyOutline(long: boolean): Pt[] {
  const right: Pt[] = long
    ? [
        [0.0, 0.8], [0.12, 0.84], [0.24, 0.92], [0.56, 0.82], [0.8, 0.56], [0.92, 0.1], [1.0, -0.42], [0.86, -0.47],
        [0.78, -0.05], [0.62, 0.3], [0.57, -0.15], [0.6, -0.9], [0.3, -0.95],
      ]
    : [
        [0.0, 0.8], [0.12, 0.84], [0.24, 0.92], [0.56, 0.82], [0.8, 0.66], [0.99, 0.42], [0.82, 0.2], [0.62, 0.34],
        [0.57, -0.15], [0.6, -0.9], [0.3, -0.95],
      ];
  // la mitad izquierda es el reflejo; quitamos los puntos sobre el eje para evitar duplicados
  return mirrorHalf(right).filter((p, i, arr) => !(p[0] === 0 && arr.findIndex((q) => q[0] === 0 && q[1] === p[1]) !== i));
}

function paintPattern(ctx: CanvasRenderingContext2D, S: number, cfg: JerseyConfig, back: boolean) {
  ctx.fillStyle = cfg.base;
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = cfg.secondary;
  switch (cfg.pattern) {
    case "stripes": {
      const w = S / 10;
      for (let x = w * 0.5; x < S; x += w * 2) ctx.fillRect(x, 0, w, S);
      break;
    }
    case "pinstripe": {
      const w = S / 30;
      ctx.globalAlpha = 0.55;
      for (let x = w * 0.5; x < S; x += w * 2.2) ctx.fillRect(x, 0, S * 0.004, S);
      ctx.globalAlpha = 1;
      break;
    }
    case "hoops": {
      const h = S / 11;
      for (let y = h * 0.6; y < S; y += h * 2) ctx.fillRect(0, y, S, h);
      break;
    }
    case "sash": {
      if (back) break;
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(back ? -0.7 : 0.7);
      ctx.fillRect(-S, -S * 0.07, S * 2, S * 0.14);
      ctx.restore();
      break;
    }
    case "halves": {
      if (back) ctx.fillRect(S / 2, 0, S / 2, S);
      else ctx.fillRect(0, 0, S / 2, S);
      break;
    }
    case "chevron": {
      ctx.globalAlpha = 0.85;
      const step = S / 7;
      ctx.lineWidth = S * 0.035;
      ctx.strokeStyle = cfg.secondary;
      for (let y = S * 0.15; y < S * 1.3; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y - S * 0.25);
        ctx.lineTo(S / 2, y);
        ctx.lineTo(S, y - S * 0.25);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case "fade": {
      const g = ctx.createLinearGradient(0, S * 0.25, 0, S);
      g.addColorStop(0, cfg.base);
      g.addColorStop(1, cfg.secondary);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // semitono que se disuelve hacia arriba
      ctx.fillStyle = cfg.accent;
      for (let y = S * 0.55; y < S; y += S / 70)
        for (let x = 0; x < S; x += S / 70) {
          const r = ((y - S * 0.55) / (S * 0.45)) * (S / 220);
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(x + ((y / (S / 70)) % 2) * (S / 140), y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.globalAlpha = 1;
      break;
    }
    default:
      break;
  }
}

function paintTrims(ctx: CanvasRenderingContext2D, S: number, cfg: JerseyConfig, back: boolean) {
  const t = toC(S);
  const trim = cfg.retro ? cfg.secondary : cfg.accent;
  ctx.strokeStyle = trim;
  ctx.lineCap = "round";
  // puños
  ctx.lineWidth = S * 0.035;
  const cuffs: [Pt, Pt][] =
    cfg.sleeves === "long" ? [[[1.0, -0.42], [0.86, -0.47]]] : [[[0.99, 0.42], [0.82, 0.2]]];
  for (const [a, b] of cuffs) {
    for (const sx of [1, -1]) {
      const A = t([a[0] * sx, a[1]]), B = t([b[0] * sx, b[1]]);
      ctx.beginPath();
      ctx.moveTo(A[0], A[1]);
      ctx.lineTo(B[0], B[1]);
      ctx.stroke();
    }
  }
  // cuello
  const L = t([-0.24, 0.92]), R = t([0.24, 0.92]);
  if (!back && cfg.collar === "v") {
    const V = t([0, 0.62]);
    ctx.fillStyle = shade(cfg.base, -0.18);
    ctx.beginPath();
    ctx.moveTo(L[0], L[1]);
    ctx.lineTo(V[0], V[1]);
    ctx.lineTo(R[0], R[1]);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = S * 0.028;
    ctx.beginPath();
    ctx.moveTo(L[0], L[1]);
    ctx.lineTo(V[0], V[1]);
    ctx.lineTo(R[0], R[1]);
    ctx.stroke();
  } else if (!back && cfg.collar === "polo") {
    // solapas del cuello polo + tapeta con botones
    ctx.fillStyle = trim;
    for (const sx of [1, -1]) {
      const a = t([0.02 * sx, 0.74]), b = t([0.26 * sx, 0.93]), c = t([0.3 * sx, 0.76]), d = t([0.06 * sx, 0.62]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.closePath();
      ctx.fill();
    }
    const p1 = t([-0.035, 0.72]);
    ctx.fillStyle = shade(cfg.base, -0.12);
    ctx.fillRect(p1[0], p1[1], S * 0.035, S * 0.12);
    ctx.fillStyle = "#f4efe2";
    for (let k = 0; k < 3; k++) {
      const b = t([0, 0.69 - k * 0.045]);
      ctx.beginPath();
      ctx.arc(b[0], b[1], S * 0.007, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // redondo (y la espalda de todos)
    const C = t([0, back ? 0.84 : 0.76]);
    ctx.lineWidth = S * 0.03;
    ctx.beginPath();
    ctx.moveTo(L[0], L[1]);
    ctx.quadraticCurveTo(C[0], C[1] + S * 0.02, R[0], R[1]);
    ctx.stroke();
  }
  // ribete lateral fino (no retro)
  if (!cfg.retro) {
    ctx.lineWidth = S * 0.008;
    ctx.globalAlpha = 0.8;
    for (const sx of [1, -1]) {
      const a = t([0.585 * sx, 0.32]), b = t([0.58 * sx, -0.9]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function inkFor(cfg: JerseyConfig) {
  if (cfg.printColor) return cfg.printColor;
  const accentOk = Math.abs(luminance(cfg.accent) - luminance(cfg.base)) > 0.3;
  if (cfg.pattern === "stripes" || cfg.pattern === "hoops" || cfg.pattern === "halves") {
    return luminance(cfg.base) + luminance(cfg.secondary) > 1 ? "#111614" : "#f6f1e6";
  }
  return accentOk ? cfg.accent : contrastInk(cfg.base);
}

/** Ribetes pintados: en la camiseta real el cuello y los puños son mallas aparte, así que se omiten (trims = false) */
export function jerseyFront(ctx: CanvasRenderingContext2D, S: number, cfg: JerseyConfig, trims = true) {
  paintPattern(ctx, S, cfg, false);
  if (trims) paintTrims(ctx, S, cfg, false);
  const t = toC(S);
  const ink = inkFor(cfg);
  const crestPos = t([0.27, 0.5]);
  drawCrest(ctx, crestPos[0], crestPos[1], S * (cfg.retro ? 0.06 : 0.05), ink, cfg.retro ? cfg.base : "transparent");
  if (!cfg.retro) {
    const wm = t([0, 0.18]);
    ctx.fillStyle = ink;
    ctx.font = `900 ${S * 0.1}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("KANCHA", wm[0], wm[1]);
    // marca de la línea en el pecho derecho
    const lp = t([-0.27, 0.5]);
    ctx.font = `800 ${S * 0.026}px ${fontFamily("--font-display")}`;
    ctx.fillText("ORIGEN", lp[0], lp[1]);
  } else if (cfg.number) {
    const np = t([-0.27, 0.48]);
    ctx.fillStyle = ink;
    ctx.font = `800 ${S * 0.09}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cfg.number, np[0], np[1]);
  }
  knit(ctx, S, 9);
}

export function jerseyBack(ctx: CanvasRenderingContext2D, S: number, cfg: JerseyConfig, trims = true) {
  paintPattern(ctx, S, cfg, true);
  if (trims) paintTrims(ctx, S, cfg, true);
  const t = toC(S);
  const ink = inkFor(cfg);
  const style = cfg.numberStyle ?? "modern";
  const fam = style === "classic" ? fontFamily("--font-serif") : fontFamily("--font-display");
  const name = (cfg.name ?? "").toUpperCase().slice(0, 14);
  const number = (cfg.number ?? "").slice(0, 2);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (name) {
    // nombre en arco
    const c = t([0, -0.35]);
    const R = S * 0.52;
    const size = S * (name.length > 10 ? 0.06 : 0.075);
    ctx.font = style === "classic" ? `italic 400 ${size * 1.15}px ${fam}` : `800 ${size}px ${fam}`;
    const spacing = size * 0.06;
    const widths = [...name].map((ch) => ctx.measureText(ch).width + spacing);
    const total = widths.reduce((a, b) => a + b, 0);
    let ang = -total / R / 2;
    for (let i = 0; i < name.length; i++) {
      const w = widths[i];
      const a = ang + w / R / 2;
      ctx.save();
      ctx.translate(c[0] + Math.sin(a) * R, c[1] - Math.cos(a) * R);
      ctx.rotate(a);
      ctx.fillText(name[i], 0, 0);
      ctx.restore();
      ang += w / R;
    }
  }
  if (number) {
    const np = t([0, 0.02]);
    if (style === "classic") {
      // número clásico: serifa itálica, como las camisetas de los 70
      ctx.font = `italic 400 ${S * 0.42}px ${fam}`;
      ctx.fillText(number, np[0], np[1]);
    } else if (style === "outline") {
      // número hueco: solo el contorno del color de impresión
      ctx.font = `900 ${S * 0.36}px ${fam}`;
      ctx.lineJoin = "round";
      ctx.lineWidth = S * 0.014;
      ctx.strokeStyle = ink;
      ctx.strokeText(number, np[0], np[1]);
    } else if (cfg.retro) {
      ctx.font = `900 ${S * 0.36}px ${fam}`;
      ctx.fillText(number, np[0], np[1]);
    } else {
      ctx.font = `900 ${S * 0.36}px ${fam}`;
      ctx.lineWidth = S * 0.012;
      ctx.strokeStyle = shade(cfg.base, -0.25);
      ctx.strokeText(number, np[0] + S * 0.008, np[1] + S * 0.008);
      ctx.fillText(number, np[0], np[1]);
    }
  } else {
    const lp = t([0, 0.72]);
    drawCrest(ctx, lp[0], lp[1], S * 0.025, ink, "transparent");
  }
  knit(ctx, S, 9);
}

export function buildJersey(cfg: JerseyConfig) {
  const long = cfg.sleeves === "long";
  const outline = jerseyOutline(long);
  return buildInflated({
    mask: (ctx, S) => polyPath(ctx, S, outline),
    front: (ctx, S) => jerseyFront(ctx, S, cfg),
    back: (ctx, S) => jerseyBack(ctx, S, cfg),
    depth: 0.16,
    radius: 0.42,
    wrinkles: 0.008,
    sheen: cfg.retro ? 0.3 : 0.7,
    roughness: cfg.retro ? 0.9 : 0.7,
  });
}

/** Color de cuello y puños (el mismo que usan los ribetes pintados) */
export const jerseyTrim = (cfg: JerseyConfig) => (cfg.retro ? cfg.secondary : cfg.accent);

// ── Lienzos para las prendas reales (public/models/kit.glb) ──
// Cada prenda se proyecta de frente sobre el lienzo; ver scripts/models/build-kit.mjs para el encuadre.

/** Pantaloneta real: cintura arriba (y≈0.7), ruedo abajo (y≈-0.7), costados en x≈±0.57 */
export function shortsCanvas(ctx: CanvasRenderingContext2D, S: number, cfg: ShortsConfig, back: boolean) {
  const t = toC(S);
  ctx.fillStyle = cfg.base;
  ctx.fillRect(0, 0, S, S);
  // franjas laterales
  ctx.fillStyle = cfg.stripe;
  for (const sx of [1, -1]) {
    // franja simétrica pegada al costado (de |x| = 0.47 a 0.55)
    const a = t([0.47 * sx, 0.62]), b = t([0.55 * sx, -0.75]);
    ctx.fillRect(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), b[1] - a[1]);
  }
  // ribete del ruedo
  const hem = t([0, -0.62]);
  ctx.fillRect(0, hem[1], S, S * 0.012);
  if (!back) {
    const c = t([-0.27, -0.38]);
    drawCrest(ctx, c[0], c[1], S * 0.04, cfg.stripe, "transparent");
  } else if (cfg.number) {
    const c = t([0.27, -0.38]);
    ctx.fillStyle = cfg.stripe;
    ctx.font = `900 ${S * 0.09}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cfg.number, c[0], c[1]);
  }
  knit(ctx, S, 8);
}

/** Media real: puño arriba (y≈0.92), pie abajo (y≈-0.92); cada media centrada en x = 0 */
export function socksCanvas(ctx: CanvasRenderingContext2D, S: number, cfg: SockConfig, back: boolean) {
  const t = toC(S);
  ctx.fillStyle = cfg.base;
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = cfg.stripe;
  const s1 = t([0, 0.74]);
  ctx.fillRect(0, s1[1], S, S * 0.03);
  ctx.fillRect(0, s1[1] + S * 0.05, S, S * 0.03);
  // pie reforzado
  ctx.fillStyle = shade(cfg.base, -0.07);
  const foot = t([0, -0.66]);
  ctx.fillRect(0, foot[1], S, S);
  if (!back) {
    const c = t([0, 0.42]);
    drawCrest(ctx, c[0], c[1], S * 0.04, cfg.stripe, "transparent");
  }
  knit(ctx, S, 12);
}

// ───────────────────────── SHORT ─────────────────────────

export function buildShorts(cfg: ShortsConfig) {
  const outline: Pt[] = mirrorHalf([
    [0.0, 0.62], [0.62, 0.62], [0.7, 0.2], [0.78, -0.55], [0.12, -0.62], [0.04, -0.18],
  ]).filter((p, i) => !(i > 5 && p[0] === 0 && p[1] === 0.62));
  const paint = (back: boolean) => (ctx: CanvasRenderingContext2D, S: number) => {
    const t = toC(S);
    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, S, S);
    const wb = t([0, 0.62]);
    ctx.fillStyle = shade(cfg.base, -0.12);
    ctx.fillRect(0, wb[1], S, S * 0.08);
    ctx.strokeStyle = cfg.stripe;
    ctx.lineWidth = S * 0.04;
    for (const sx of [1, -1]) {
      const a = t([0.66 * sx, 0.6]), b = t([0.76 * sx, -0.6]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    if (!back) {
      const c = t([-0.4, -0.3]);
      drawCrest(ctx, c[0], c[1], S * 0.045, cfg.stripe, "transparent");
      // cordón
      const k = t([0, 0.52]);
      ctx.strokeStyle = "#f4efe2";
      ctx.lineWidth = S * 0.008;
      ctx.beginPath();
      ctx.moveTo(k[0] - S * 0.02, k[1]);
      ctx.quadraticCurveTo(k[0] - S * 0.04, k[1] + S * 0.08, k[0] - S * 0.01, k[1] + S * 0.1);
      ctx.moveTo(k[0] + S * 0.02, k[1]);
      ctx.quadraticCurveTo(k[0] + S * 0.04, k[1] + S * 0.08, k[0] + S * 0.01, k[1] + S * 0.1);
      ctx.stroke();
    } else if (cfg.number) {
      const c = t([0.4, -0.3]);
      ctx.fillStyle = cfg.stripe;
      ctx.font = `900 ${S * 0.1}px ${fontFamily("--font-display")}`;
      ctx.textAlign = "center";
      ctx.fillText(cfg.number, c[0], c[1]);
    }
    knit(ctx, S, 8);
  };
  return buildInflated({ mask: (ctx, S) => polyPath(ctx, S, outline), front: paint(false), back: paint(true), depth: 0.14, radius: 0.35 });
}

// ───────────────────────── MEDIA ─────────────────────────

export function buildSock(cfg: SockConfig) {
  const outline: Pt[] = [
    [-0.3, 0.95], [0.14, 0.95], [0.14, -0.3], [0.3, -0.46], [0.78, -0.52], [0.92, -0.7], [0.78, -0.88], [-0.1, -0.88],
    [-0.3, -0.75], [-0.3, -0.4],
  ];
  const paint = (ctx: CanvasRenderingContext2D, S: number) => {
    const t = toC(S);
    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = shade(cfg.base, -0.08);
    const cuff = t([-1, 0.95]);
    ctx.fillRect(0, cuff[1], S, S * 0.09);
    ctx.fillStyle = cfg.stripe;
    const s1 = t([-1, 0.78]);
    ctx.fillRect(0, s1[1], S, S * 0.035);
    ctx.fillRect(0, s1[1] + S * 0.06, S, S * 0.035);
    // talón y punta reforzados
    ctx.fillStyle = shade(cfg.base, -0.15);
    const heel = t([-0.2, -0.72]);
    ctx.beginPath();
    ctx.arc(heel[0], heel[1], S * 0.1, 0, Math.PI * 2);
    ctx.fill();
    const toe = t([0.82, -0.7]);
    ctx.beginPath();
    ctx.arc(toe[0], toe[1], S * 0.09, 0, Math.PI * 2);
    ctx.fill();
    const c = t([-0.08, 0.35]);
    drawCrest(ctx, c[0], c[1], S * 0.05, cfg.stripe, "transparent");
    knit(ctx, S, 12);
  };
  return buildInflated({ mask: (ctx, S) => polyPath(ctx, S, outline), front: paint, back: paint, depth: 0.12, radius: 0.18 });
}

// ───────────────────────── GUANTE ─────────────────────────

function gloveMask(ctx: CanvasRenderingContext2D, S: number) {
  const u = S / 2;
  const X = (x: number) => (x + 1) * u;
  const Y = (y: number) => (1 - y) * u;
  // palma y muñequera
  ctx.roundRect(X(-0.42), Y(0.15), 0.84 * u, 0.75 * u, 0.2 * u);
  ctx.roundRect(X(-0.38), Y(-0.45), 0.76 * u, 0.42 * u, 0.08 * u);
  // dedos
  const fingers: [number, number, number][] = [
    [-0.38, 0.6, 0.19], [-0.17, 0.82, 0.2], [0.05, 0.88, 0.2], [0.26, 0.72, 0.18],
  ];
  for (const [x, top, w] of fingers) ctx.roundRect(X(x), Y(top), w * u, (top - 0.0) * u, (w / 2) * u);
  // pulgar inclinado
  ctx.save();
  ctx.translate(X(-0.46), Y(-0.05));
  ctx.rotate(-0.75);
  ctx.roundRect(-0.11 * u, -0.58 * u, 0.22 * u, 0.62 * u, 0.11 * u);
  ctx.restore();
}

export function buildGlove(cfg: GloveConfig) {
  const palm = (ctx: CanvasRenderingContext2D, S: number) => {
    ctx.fillStyle = cfg.palm;
    ctx.fillRect(0, 0, S, S);
    // textura de látex
    ctx.fillStyle = shade(cfg.palm, -0.06);
    for (let y = 0; y < S; y += S / 90) for (let x = (y / (S / 90)) % 2 ? S / 180 : 0; x < S; x += S / 90) ctx.fillRect(x, y, S / 260, S / 260);
    ctx.fillStyle = cfg.back;
    ctx.fillRect(0, S * 0.71, S, S * 0.3);
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(0, S * 0.75, S, S * 0.025);
    knit(ctx, S, 6);
  };
  const back = (ctx: CanvasRenderingContext2D, S: number) => {
    ctx.fillStyle = cfg.back;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = S * 0.02;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(S * (0.25 + i * 0.11), S * 0.12);
      ctx.lineTo(S * (0.27 + i * 0.11), S * 0.35);
      ctx.stroke();
    }
    ctx.fillStyle = cfg.accent;
    ctx.fillRect(0, S * 0.72, S, S * 0.12);
    ctx.fillStyle = contrastInk(cfg.accent);
    ctx.font = `900 ${S * 0.07}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MURO", S * 0.5, S * 0.785);
    drawCrest(ctx, S * 0.5, S * 0.55, S * 0.07, cfg.accent, "transparent");
    knit(ctx, S, 8);
  };
  return buildInflated({ mask: gloveMask, front: palm, back, depth: 0.18, radius: 0.16, roughness: 0.85, sheen: 0.2 });
}

// ───────────────────────── CANILLERA ─────────────────────────

export function buildShinguard(cfg: ShinguardConfig) {
  const outline: Pt[] = mirrorHalf([
    [0.0, 0.95], [0.42, 0.88], [0.55, 0.5], [0.5, -0.3], [0.3, -0.85], [0.0, -0.95],
  ]).filter((p, i, arr) => arr.findIndex((q) => q[0] === p[0] && q[1] === p[1]) === i);
  const front = (ctx: CanvasRenderingContext2D, S: number) => {
    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, S, S);
    // trama de carbono
    const step = S / 64;
    for (let y = 0; y < S; y += step)
      for (let x = 0; x < S; x += step) {
        const on = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = on ? shade(cfg.base, 0.06) : shade(cfg.base, -0.02);
        ctx.fillRect(x, y, step, step);
      }
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = S * 0.03;
    ctx.beginPath();
    ctx.moveTo(S * 0.3, S * 0.62);
    ctx.lineTo(S * 0.5, S * 0.75);
    ctx.lineTo(S * 0.7, S * 0.62);
    ctx.stroke();
    drawCrest(ctx, S * 0.5, S * 0.35, S * 0.09, cfg.accent, "transparent");
  };
  const back = (ctx: CanvasRenderingContext2D, S: number) => {
    ctx.fillStyle = "#d9d4c7";
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = "#c4bfb1";
    for (let y = 0; y < S; y += S / 26)
      for (let x = ((y / (S / 26)) % 2) * (S / 52); x < S; x += S / 26) {
        ctx.beginPath();
        ctx.arc(x, y, S / 70, 0, Math.PI * 2);
        ctx.fill();
      }
  };
  const g = buildInflated({ mask: (ctx, S) => polyPath(ctx, S, outline), front, back, depth: 0.1, radius: 0.3, roughness: 0.35, sheen: 0 });
  // curvatura de la canillera
  g.children.forEach((m) => {
    const geo = (m as THREE.Mesh).geometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, pos.getZ(i) + (m.rotation.y ? 1 : -1) * x * x * 0.35);
    }
    geo.computeVertexNormals();
  });
  return g;
}
