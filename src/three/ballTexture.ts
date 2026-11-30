import * as THREE from "three";
import type { BallConfig } from "./types";
import { canvasTexture, hexToRgb, makeCanvas, fontFamily } from "./util";

// 12 vértices del icosaedro + 20 centros de cara = las 32 piezas de un balón (Voronoi esférico)
function soccerSites() {
  const p = (1 + Math.sqrt(5)) / 2;
  const raw: [number, number, number][] = [
    [-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0],
    [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p],
    [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1],
  ];
  const verts = raw.map((v) => new THREE.Vector3(...v).normalize());
  const faces: THREE.Vector3[] = [];
  const edge = verts[0].distanceTo(verts[1]) + 1e-3;
  for (let a = 0; a < 12; a++)
    for (let b = a + 1; b < 12; b++)
      for (let c = b + 1; c < 12; c++) {
        if (verts[a].distanceTo(verts[b]) < edge && verts[b].distanceTo(verts[c]) < edge && verts[a].distanceTo(verts[c]) < edge)
          faces.push(new THREE.Vector3().add(verts[a]).add(verts[b]).add(verts[c]).normalize());
      }
  return { verts, faces };
}

const cache = new Map<string, { map: THREE.Texture; bump: THREE.Texture }>();

export function ballTextures(cfg: BallConfig, W = 1024) {
  const key = JSON.stringify(cfg) + W;
  const hit = cache.get(key);
  if (hit) return hit;
  const H = W / 2;
  const { c, ctx } = makeCanvas(W, H);
  const { c: bc, ctx: bctx } = makeCanvas(W, H);
  const img = ctx.createImageData(W, H);
  const bimg = bctx.createImageData(W, H);
  const P = hexToRgb(cfg.primary);
  const S = hexToRgb(cfg.secondary);
  const SEAM = hexToRgb(cfg.seam ?? "#888888");

  const { verts, faces } = soccerSites();
  const sites = [...verts, ...faces];
  const sx = sites.map((s) => s.x), sy = sites.map((s) => s.y), sz = sites.map((s) => s.z);

  for (let py = 0; py < H; py++) {
    const theta = ((py + 0.5) / H) * Math.PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let px = 0; px < W; px++) {
      const phi = ((px + 0.5) / W) * Math.PI * 2;
      const x = -Math.cos(phi) * st, y = ct, z = Math.sin(phi) * st;
      let col = P;
      let bump = 255;
      if (cfg.kind === "soccer" || cfg.kind === "futsal") {
        let d1 = -2, d2 = -2, i1 = 0;
        for (let i = 0; i < 32; i++) {
          const d = x * sx[i] + y * sy[i] + z * sz[i];
          if (d > d1) { d2 = d1; d1 = d; i1 = i; } else if (d > d2) d2 = d;
        }
        const gap = d1 - d2;
        const pent = i1 < 12;
        if (cfg.kind === "futsal") col = pent ? S : (i1 % 3 === 0 ? S : P);
        else col = pent ? S : P;
        // costura con borde suavizado (antialiasing)
        const k = Math.min(1, Math.max(0, (gap - 0.006) / 0.008));
        if (k < 1) col = [SEAM[0] + (col[0] - SEAM[0]) * k, SEAM[1] + (col[1] - SEAM[1]) * k, SEAM[2] + (col[2] - SEAM[2]) * k];
        bump = k < 1 ? 40 + k * 160 : 255 - Math.max(0, 0.06 - gap) * 900; // panel ligeramente abombado
      } else if (cfg.kind === "basket") {
        const w = 0.018;
        const line =
          Math.abs(y) < w ||
          Math.abs(x) < w ||
          Math.abs(Math.abs(z) - (0.72 - 0.28 * y * y)) < w;
        if (line) { col = S; bump = 30; }
        else {
          // granulado del cuero
          const g = Math.sin(px * 1.7) * Math.sin(py * 1.9) * 0.5 + 0.5;
          bump = 200 + g * 55;
          const k = 0.92 + g * 0.08;
          col = [P[0] * k, P[1] * k, P[2] * k] as [number, number, number];
        }
      } else {
        // voleibol: tres grupos de tres franjas
        const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
        let t: number, group: number;
        if (ax >= ay && ax >= az) { group = 0; t = y / ax; }
        else if (ay >= ax && ay >= az) { group = 1; t = z / ay; }
        else { group = 2; t = x / az; }
        const band = t < -0.33 ? 0 : t < 0.33 ? 1 : 2;
        const edgeDist = Math.min(Math.abs(t + 0.33), Math.abs(t - 0.33));
        const axisEdge = Math.min(Math.abs(ax - ay), Math.abs(ay - az), Math.abs(ax - az));
        col = band === 1 ? (group === 1 ? SEAM : S) : P;
        if (edgeDist < 0.02 || axisEdge < 0.012) { col = [col[0] * 0.55, col[1] * 0.55, col[2] * 0.55]; bump = 40; }
      }
      const i = (py * W + px) * 4;
      img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = 255;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = Math.max(0, Math.min(255, bump)); bimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  // marca KANCHA impresa en un panel
  if (cfg.kind !== "basket") {
    ctx.save();
    ctx.fillStyle = cfg.kind === "volley" ? cfg.secondary : cfg.secondary;
    ctx.globalAlpha = 0.9;
    ctx.font = `800 ${W * 0.028}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.fillText("KANCHA", W * 0.25, H * 0.53);
    ctx.fillText("KANCHA", W * 0.75, H * 0.53);
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = cfg.secondary;
    ctx.font = `800 ${W * 0.03}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.fillText("KANCHA ARO", W * 0.125, H * 0.42);
    ctx.restore();
  }

  const res = { map: canvasTexture(c), bump: canvasTexture(bc, false) };
  res.map.userData.shared = true;
  res.bump.userData.shared = true;
  cache.set(key, res);
  return res;
}
