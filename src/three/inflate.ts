import * as THREE from "three";
import { canvasTexture, makeCanvas } from "./util";

/**
 * "Infla" una silueta 2D: genera un frente y un dorso con relieve que se unen en el borde.
 * Ideal para prendas, guantes y canilleras con aspecto acolchado.
 */
export type InflateOptions = {
  size?: number; // lado del plano en unidades del mundo
  depth?: number; // grosor máximo (por cara)
  radius?: number; // distancia al borde en la que se alcanza el grosor máximo
  segments?: number;
  texSize?: number;
  mask: (ctx: CanvasRenderingContext2D, S: number) => void; // traza el path (sin rellenar)
  front: (ctx: CanvasRenderingContext2D, S: number) => void;
  back: (ctx: CanvasRenderingContext2D, S: number) => void;
  roughness?: number;
  sheen?: number;
  wrinkles?: number;
};

function distanceField(mask: (ctx: CanvasRenderingContext2D, S: number) => void, L: number) {
  const { ctx } = makeCanvas(L);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, L, L);
  ctx.beginPath();
  mask(ctx, L);
  ctx.fillStyle = "#fff";
  ctx.fill();
  const px = ctx.getImageData(0, 0, L, L).data;
  const INF = 1e9;
  const d = new Float32Array(L * L);
  for (let i = 0; i < L * L; i++) d[i] = px[i * 4] > 127 ? INF : 0;
  // chamfer 3-4 en dos pasadas (aprox. euclidiana)
  const a = 1, b = Math.SQRT2;
  for (let y = 0; y < L; y++)
    for (let x = 0; x < L; x++) {
      const i = y * L + x;
      if (d[i] === 0) continue;
      let m = d[i];
      if (x > 0) m = Math.min(m, d[i - 1] + a);
      if (y > 0) m = Math.min(m, d[i - L] + a);
      if (x > 0 && y > 0) m = Math.min(m, d[i - L - 1] + b);
      if (x < L - 1 && y > 0) m = Math.min(m, d[i - L + 1] + b);
      if (x === 0 || y === 0 || x === L - 1) m = Math.min(m, 1);
      d[i] = m;
    }
  for (let y = L - 1; y >= 0; y--)
    for (let x = L - 1; x >= 0; x--) {
      const i = y * L + x;
      if (d[i] === 0) continue;
      let m = d[i];
      if (x < L - 1) m = Math.min(m, d[i + 1] + a);
      if (y < L - 1) m = Math.min(m, d[i + L] + a);
      if (x < L - 1 && y < L - 1) m = Math.min(m, d[i + L + 1] + b);
      if (x > 0 && y < L - 1) m = Math.min(m, d[i + L - 1] + b);
      if (y === L - 1) m = Math.min(m, 1);
      d[i] = m;
    }
  return (u: number, v: number) => {
    // bilineal; u,v en [0,1] con v=0 arriba
    const fx = Math.max(0, Math.min(L - 1.001, u * L - 0.5));
    const fy = Math.max(0, Math.min(L - 1.001, v * L - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const g = (x: number, y: number) => d[y * L + x];
    return (
      g(x0, y0) * (1 - tx) * (1 - ty) + g(x0 + 1, y0) * tx * (1 - ty) + g(x0, y0 + 1) * (1 - tx) * ty + g(x0 + 1, y0 + 1) * tx * ty
    );
  };
}

export function buildInflated(o: InflateOptions) {
  const size = o.size ?? 2;
  const depth = o.depth ?? 0.2;
  const radius = o.radius ?? 0.35;
  const seg = o.segments ?? 110;
  const S = o.texSize ?? 1024;
  const L = 160;
  const field = distanceField(o.mask, L);
  const pxToWorld = size / L;

  const paint = (mirror: boolean, draw: (ctx: CanvasRenderingContext2D, S: number) => void) => {
    const { c, ctx } = makeCanvas(S);
    ctx.save();
    if (mirror) {
      ctx.translate(S, 0);
      ctx.scale(-1, 1);
    }
    ctx.beginPath();
    o.mask(ctx, S);
    ctx.restore();
    ctx.save();
    ctx.clip();
    draw(ctx, S);
    ctx.restore();
    return canvasTexture(c);
  };

  const makeSide = (mirror: boolean, map: THREE.Texture) => {
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      let u = x / size + 0.5;
      const v = 0.5 - y / size;
      if (mirror) u = 1 - u;
      const dist = field(u, v) * pxToWorld;
      const t = Math.min(dist / radius, 1);
      let z = depth * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
      if (o.wrinkles && t > 0.3) z += o.wrinkles * Math.sin(x * 7.3 + y * 2.1) * Math.sin(y * 5.1 - x * 1.3) * t;
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      alphaTest: 0.5,
      roughness: o.roughness ?? 0.78,
      sheen: (o.sheen ?? 0.6) * 0.5,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color("#d8d2c4"),
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    if (mirror) mesh.rotation.y = Math.PI;
    return mesh;
  };

  const g = new THREE.Group();
  g.add(makeSide(false, paint(false, o.front)));
  g.add(makeSide(true, paint(true, o.back)));
  return g;
}
