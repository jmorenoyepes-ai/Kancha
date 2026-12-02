import * as THREE from "three";
import type { BagConfig, BallConfig, BootConfig, BottleConfig, ModelSpec } from "./types";
import { ballTextures } from "./ballTexture";
import { buildGlove, buildJersey, buildShinguard, buildShorts, buildSock } from "./garments";
import { canvasTexture, contrastInk, drawCrest, fontFamily, knit, makeCanvas, shade } from "./util";

const sp = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
const smooth = (t: number) => t * t * (3 - 2 * t);

function profile(keys: [number, number][], u: number) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [u1, v1] = keys[i];
    const [u0, v0] = keys[i - 1];
    if (u <= u1) return v0 + (v1 - v0) * smooth((u - u0) / (u1 - u0));
  }
  return keys[keys.length - 1][1];
}

// ───────────────────────── GUAYO / TENIS ─────────────────────────

export type ExplodePart = { object: THREE.Object3D; offset: THREE.Vector3; label: string; detail: string };

function upperTexture(cfg: BootConfig) {
  const W = 1024, H = 512;
  const { c, ctx } = makeCanvas(W, H);
  ctx.fillStyle = cfg.upper;
  ctx.fillRect(0, 0, W, H);
  // trama tejida
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = shade(cfg.upper, -0.3);
  for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2);
  ctx.globalAlpha = 1;
  // puntera y talón con otro tono
  ctx.fillStyle = shade(cfg.upper, -0.06);
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.32, W * 0.07, H * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  const heel = (x: number) => {
    ctx.fillStyle = cfg.accent;
    ctx.beginPath();
    ctx.ellipse(x, H * 0.36, W * 0.055, H * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  heel(0);
  heel(W);
  ctx.save();
  ctx.fillStyle = contrastInk(cfg.accent);
  ctx.font = `900 ${H * 0.05}px ${fontFamily("--font-display")}`;
  ctx.textAlign = "center";
  ctx.translate(W - W * 0.012, H * 0.36);
  ctx.fillText("K", 0, 0);
  ctx.restore();

  // diseño lateral (ambos lados: lateral en x=0.25W, medial en x=0.75W)
  ctx.fillStyle = cfg.accent;
  ctx.strokeStyle = cfg.accent;
  for (const cx of [0.25 * W, 0.75 * W]) {
    const dir = cx < W / 2 ? 1 : -1; // hacia la punta
    if (cfg.stripe === "triple") {
      for (let k = -1; k <= 1; k++) {
        const x = cx + k * W * 0.028 * dir;
        ctx.beginPath();
        ctx.moveTo(x - W * 0.006, H * 0.47);
        ctx.lineTo(x + W * 0.006, H * 0.47);
        ctx.lineTo(x + W * 0.03 * dir + W * 0.006, H * 0.17);
        ctx.lineTo(x + W * 0.03 * dir - W * 0.006, H * 0.17);
        ctx.closePath();
        ctx.fill();
      }
    } else if (cfg.stripe === "wave") {
      ctx.lineWidth = H * 0.03;
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.01) {
        const x = cx - dir * W * 0.2 + dir * t * W * 0.4;
        const y = H * (0.36 + Math.sin(t * Math.PI * 2.2) * 0.06 - t * 0.06);
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (cfg.stripe === "bolt") {
      ctx.lineWidth = H * 0.028;
      ctx.lineJoin = "miter";
      ctx.beginPath();
      const pts = [
        [-0.18, 0.42], [-0.06, 0.3], [-0.01, 0.4], [0.1, 0.24], [0.14, 0.33], [0.2, 0.2],
      ];
      pts.forEach(([x, y], i) => {
        const px = cx + dir * x * W;
        if (i === 0) ctx.moveTo(px, y * H);
        else ctx.lineTo(px, y * H);
      });
      ctx.stroke();
    }
    // logotipo lateral
    ctx.save();
    ctx.fillStyle = cfg.accent;
    ctx.globalAlpha = 0.9;
    ctx.font = `800 ${H * 0.04}px ${fontFamily("--font-display")}`;
    ctx.textAlign = "center";
    ctx.translate(cx - dir * W * 0.12, H * 0.43);
    ctx.scale(dir, 1);
    ctx.fillText("KANCHA", 0, 0);
    ctx.restore();
  }
  // perforaciones
  ctx.fillStyle = shade(cfg.upper, -0.25);
  for (let i = 0; i < 40; i++) {
    const x = W * (0.42 + (i % 8) * 0.02), y = H * (0.1 + Math.floor(i / 8) * 0.025);
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvasTexture(c);
}

export function buildBoot(cfg: BootConfig) {
  const sneaker = cfg.kind === "sneaker";
  const turf = cfg.kind === "turf";
  const group = new THREE.Group();
  const parts: ExplodePart[] = [];
  const H = sneaker
    ? ([[0, 0.78], [0.15, 0.86], [0.3, 0.8], [0.45, 0.66], [0.65, 0.52], [0.85, 0.38], [1, 0.26]] as [number, number][])
    : ([[0, 0.72], [0.12, 0.8], [0.3, 0.77], [0.45, 0.62], [0.62, 0.5], [0.8, 0.36], [1, 0.22]] as [number, number][]);
  const Wp: [number, number][] = [[0, 0.33], [0.25, 0.36], [0.5, 0.38], [0.72, 0.45], [0.9, 0.36], [1, 0.22]];
  const lift = sneaker ? 0.1 : 0;
  const L = 1.3;

  const deform = (geo: THREE.BufferGeometry, fn: (sx: number, sy: number, sz: number) => [number, number, number]) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = fn(sp(pos.getX(i), 0.55), sp(pos.getY(i), 0.55), sp(pos.getZ(i), 0.55));
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // capellada
  const upperGeo = deform(new THREE.SphereGeometry(1, 128, 72), (sx, sy, sz) => {
    const u = (sx + 1) / 2;
    const h = profile(H, u);
    const Y = sy < 0 ? sy * 0.1 : sy * h;
    const w = profile(Wp, u) * (sy > 0 ? 1 - 0.32 * sy * sy : 1);
    return [sx * L, Y + lift, sz * w];
  });
  const upper = new THREE.Mesh(
    upperGeo,
    new THREE.MeshPhysicalMaterial({ map: upperTexture(cfg), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.3 }),
  );
  upper.castShadow = true;
  group.add(upper);

  // boca del zapato: forro oscuro + acolchado
  const hc = profile(H, 0.24);
  const collar = new THREE.Group();
  const liner = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 0.04, 48),
    new THREE.MeshStandardMaterial({ color: "#0b0d0c", roughness: 0.9 }),
  );
  liner.scale.set(0.34, 1, 0.24);
  const pad = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.11, 16, 64),
    new THREE.MeshStandardMaterial({ color: shade(cfg.upper, -0.08), roughness: 0.7 }),
  );
  pad.rotation.x = Math.PI / 2;
  pad.scale.set(0.34, 0.26, 0.4);
  collar.add(liner, pad);
  collar.position.set(-L * 0.52, hc + lift + 0.005, 0);
  collar.rotation.z = -0.12;
  group.add(collar);

  // lengüeta
  const tongue = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.05, 0.26, 4, 1, 4),
    new THREE.MeshStandardMaterial({ color: shade(cfg.upper, 0.05), roughness: 0.6 }),
  );
  tongue.position.set(-L * 0.22, profile(H, 0.38) + lift + 0.06, 0);
  tongue.rotation.z = 0.5;
  group.add(tongue);
  parts.push({ object: tongue, offset: new THREE.Vector3(0.1, 0.78, 0), label: "Lengüeta", detail: "Malla acolchada de 3 mm" });

  // cordones
  const laces = new THREE.Group();
  const laceMat = new THREE.MeshStandardMaterial({ color: cfg.laces, roughness: 0.7 });
  for (let k = 0; k < 6; k++) {
    const u = 0.4 + k * 0.055;
    const h0 = profile(H, u), h1 = profile(H, u + 0.01);
    const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.26, 4, 8), laceMat);
    lace.rotation.x = Math.PI / 2;
    lace.position.set((u * 2 - 1) * L, h0 + lift + 0.015, 0);
    lace.rotation.z = Math.atan2(h1 - h0, 0.02 * L) * 0.6;
    laces.add(lace);
  }
  group.add(laces);
  parts.push({ object: laces, offset: new THREE.Vector3(0, 0.5, 0), label: "Cordones", detail: "Planos, encerados, no se aflojan" });

  // plantilla
  const insole = new THREE.Mesh(
    deform(new THREE.SphereGeometry(1, 48, 24), (sx, sy, sz) => {
      const u = (sx + 1) / 2;
      return [sx * L * 0.94, 0.03 + sy * 0.02 + lift, sz * profile(Wp, u) * 0.82];
    }),
    new THREE.MeshStandardMaterial({ color: "#1b1f1d", roughness: 0.9 }),
  );
  group.add(insole);
  parts.push({ object: insole, offset: new THREE.Vector3(0, 1.08, 0), label: "Plantilla", detail: "Espuma de memoria que copia tu pisada" });

  // placa (carbono en guayos, espuma en tenis)
  const plate = new THREE.Mesh(
    deform(new THREE.SphereGeometry(1, 48, 24), (sx, sy, sz) => {
      const u = (sx + 1) / 2;
      return [sx * L * 0.96, -0.08 + sy * 0.018 + (sneaker ? 0 : 0), sz * profile(Wp, u) * 0.9];
    }),
    new THREE.MeshPhysicalMaterial({ color: sneaker ? "#f0ece2" : "#16191a", roughness: 0.35, clearcoat: 1, metalness: sneaker ? 0 : 0.3 }),
  );
  group.add(plate);
  parts.push({
    object: plate,
    offset: new THREE.Vector3(0, -0.35, 0),
    label: sneaker ? "Mediasuela" : "Placa de carbono",
    detail: sneaker ? "Espuma de rebote en toda la pisada" : "Devuelve energía en cada arranque",
  });

  // suela
  const soleThick = sneaker ? 0.12 : 0.06;
  const sole = new THREE.Mesh(
    deform(new THREE.SphereGeometry(1, 96, 32), (sx, sy, sz) => {
      const u = (sx + 1) / 2;
      return [sx * L * 1.025, -0.11 + sy * soleThick + (sneaker ? 0.05 : 0), sz * profile(Wp, u) * 1.07];
    }),
    new THREE.MeshPhysicalMaterial({ color: cfg.sole, roughness: sneaker ? 0.6 : 0.3, clearcoat: sneaker ? 0 : 0.8 }),
  );
  sole.castShadow = true;
  group.add(sole);
  parts.push({ object: sole, offset: new THREE.Vector3(0, -0.6, 0), label: "Suela", detail: turf ? "Goma multitaco" : sneaker ? "Caucho de agarre" : "TPU flexible" });

  // tacos
  const studs = new THREE.Group();
  const bottom = sneaker ? -0.13 : -0.17;
  const studMat = new THREE.MeshPhysicalMaterial({ color: shade(cfg.sole, -0.1), roughness: 0.35, clearcoat: 0.6 });
  if (turf) {
    const geo = new THREE.CylinderGeometry(0.022, 0.028, 0.045, 8);
    const pts: [number, number][] = [];
    for (let u = 0.06; u < 0.97; u += 0.05)
      for (let w = -0.85; w <= 0.85; w += 0.28) pts.push([u, w]);
    const inst = new THREE.InstancedMesh(geo, studMat, pts.length);
    const m = new THREE.Matrix4();
    pts.forEach(([u, w], i) => {
      m.makeTranslation((u * 2 - 1) * L * 0.98, bottom - 0.02, w * profile(Wp, u) * 0.9);
      inst.setMatrixAt(i, m);
    });
    studs.add(inst);
  } else if (!sneaker) {
    const geo = new THREE.CylinderGeometry(0.035, 0.06, 0.14, 16);
    const spots: [number, number][] = [
      [0.1, -0.55], [0.1, 0.55], [0.24, -0.6], [0.24, 0.6],
      [0.56, -0.75], [0.56, 0.75], [0.68, -0.85], [0.68, 0.85], [0.8, -0.75], [0.8, 0.75], [0.91, -0.4], [0.91, 0.4], [0.72, 0],
    ];
    for (const [u, w] of spots) {
      const s = new THREE.Mesh(geo, studMat);
      s.position.set((u * 2 - 1) * L, bottom - 0.06, w * profile(Wp, u) * 0.85);
      s.rotation.x = Math.PI;
      s.castShadow = true;
      studs.add(s);
    }
  }
  if (studs.children.length) {
    group.add(studs);
    parts.push({ object: studs, offset: new THREE.Vector3(0, -0.95, 0), label: turf ? "Microtacos" : "Tacos", detail: turf ? "60 tacos de goma para sintética" : "13 tacos cónicos para girar sin trabarse" });
  }
  parts.push({ object: upper, offset: new THREE.Vector3(0, 0, 0), label: "Capellada", detail: sneaker ? "Malla transpirable" : "Tejido de una pieza que se ajusta como una media" });

  group.userData.parts = parts;
  return group;
}

// ───────────────────────── BALÓN ─────────────────────────

export function buildBall(cfg: BallConfig) {
  const { map, bump } = ballTextures(cfg);
  const retro = cfg.kind === "soccer" && cfg.secondary === "#151515";
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 96),
    new THREE.MeshPhysicalMaterial({
      map,
      bumpMap: bump,
      bumpScale: cfg.kind === "basket" ? 2.5 : 3,
      roughness: cfg.kind === "basket" ? 0.75 : retro ? 0.62 : 0.42,
      clearcoat: cfg.kind === "basket" ? 0 : retro ? 0.15 : 0.7,
      clearcoatRoughness: 0.35,
    }),
  );
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

// ───────────────────────── TERMO ─────────────────────────

export function buildBottle(cfg: BottleConfig) {
  const pts: THREE.Vector2[] = [];
  const prof: [number, number][] = [
    [0, -1], [0.33, -1], [0.38, -0.95], [0.38, 0.45], [0.33, 0.62], [0.24, 0.72], [0.22, 0.8],
  ];
  // muestreo suave del perfil
  for (let i = 0; i < prof.length - 1; i++) {
    for (let t = 0; t < 1; t += 0.2) {
      const a = prof[i], b = prof[i + 1];
      pts.push(new THREE.Vector2(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
    }
  }
  pts.push(new THREE.Vector2(...prof[prof.length - 1]));
  const { c, ctx } = makeCanvas(1024, 512);
  ctx.fillStyle = cfg.body;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = cfg.cap;
  ctx.fillRect(0, 300, 1024, 18);
  ctx.save();
  ctx.translate(256, 250);
  ctx.rotate(-Math.PI / 2);
  ctx.font = `900 120px ${fontFamily("--font-display")}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("KANCHA", 0, 0);
  ctx.restore();
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 96),
    new THREE.MeshPhysicalMaterial({ map: canvasTexture(c), metalness: 0.35, roughness: 0.32, clearcoat: 0.6 }),
  );
  body.castShadow = true;
  const capMat = new THREE.MeshPhysicalMaterial({ color: cfg.cap, roughness: 0.4, clearcoat: 0.5 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 48), capMat);
  cap.position.y = 0.94;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 12, 32), capMat);
  loop.position.y = 1.16;
  const g = new THREE.Group();
  g.add(body, cap, loop);
  return g;
}

// ───────────────────────── MALETÍN ─────────────────────────

export function buildBag(cfg: BagConfig) {
  const geo = new THREE.CapsuleGeometry(0.55, 1.2, 16, 48);
  geo.rotateZ(Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let y = pos.getY(i);
    if (y < -0.36) y = -0.36 - (y + 0.36) * 0.15; // base plana
    pos.setY(i, y * 0.9);
    pos.setZ(i, pos.getZ(i) * 0.82);
  }
  geo.computeVertexNormals();
  const { c, ctx } = makeCanvas(512);
  ctx.fillStyle = cfg.body;
  ctx.fillRect(0, 0, 512, 512);
  knit(ctx, 512, 14);
  const body = new THREE.Mesh(
    geo,
    new THREE.MeshPhysicalMaterial({ map: canvasTexture(c), roughness: 0.85, sheen: 0.4, sheenRoughness: 0.8 }),
  );
  body.castShadow = true;
  const accentMat = new THREE.MeshPhysicalMaterial({ color: cfg.accent, roughness: 0.5, clearcoat: 0.3 });
  const g = new THREE.Group();
  g.add(body);
  for (const x of [-0.62, 0.62]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 10, 64), accentMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = x;
    ring.scale.set(1, 0.9, 0.82);
    g.add(ring);
  }
  // cremallera
  const zip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.025, 0.05), new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.5 }));
  zip.position.y = 0.495;
  g.add(zip);
  // asas
  for (const z of [-0.12, 0.12]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 12, 32, Math.PI), accentMat);
    h.position.set(0, 0.45, z);
    g.add(h);
  }
  // parche con escudo
  const { c: pc, ctx: pctx } = makeCanvas(256);
  pctx.fillStyle = cfg.accent;
  pctx.fillRect(0, 0, 256, 256);
  drawCrest(pctx, 128, 128, 90, contrastInk(cfg.accent), cfg.accent);
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.32),
    new THREE.MeshStandardMaterial({ map: canvasTexture(pc), roughness: 0.6 }),
  );
  patch.position.set(0.3, 0.02, 0.452);
  patch.rotation.y = 0.18;
  g.add(patch);
  return g;
}

// ───────────────────────── DESPACHADOR ─────────────────────────

export function buildModel(spec: ModelSpec): THREE.Group {
  let g: THREE.Group;
  switch (spec.model) {
    case "jersey": g = buildJersey(spec.config); break;
    case "boot":
    case "sneaker": g = buildBoot(spec.config); break;
    case "ball": g = buildBall(spec.config); break;
    case "glove": g = buildGlove(spec.config); break;
    case "sock": g = buildSock(spec.config); break;
    case "shinguard": g = buildShinguard(spec.config); break;
    case "shorts": g = buildShorts(spec.config); break;
    case "bottle": g = buildBottle(spec.config); break;
    case "bag": g = buildBag(spec.config); break;
    default: g = new THREE.Group();
  }
  return g;
}

/** Centra el objeto y lo escala para que su mayor dimensión mida `size` */
export function normalize(obj: THREE.Object3D, size = 2) {
  const box = new THREE.Box3().setFromObject(obj);
  const dim = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = size / Math.max(dim.x, dim.y, dim.z);
  const wrap = new THREE.Group();
  obj.position.sub(center);
  wrap.add(obj);
  wrap.scale.setScalar(s);
  return wrap;
}

/** Orientación de exhibición por tipo de producto */
export function displayRotation(model: string): [number, number, number] {
  switch (model) {
    case "boot":
    case "sneaker": return [0.18, -0.55, 0.04];
    case "ball": return [0.35, 0.6, 0];
    case "glove": return [0, 0.35, -0.1];
    case "sock": return [0, 0.35, 0];
    case "shinguard": return [0, 0.4, 0];
    case "bag": return [0.2, -0.45, 0];
    case "bottle": return [0.12, 0.4, -0.12];
    default: return [0.04, 0.32, 0];
  }
}

export function disposeObject(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !(v.userData?.shared)) v.dispose();
      mat.dispose();
    }
  });
}

/**
 * Versión asíncrona: usa modelos reales (.glb) cuando existen y, si fallan, cae al modelo procedural.
 */
export async function buildModelAsync(spec: ModelSpec): Promise<THREE.Group> {
  const { usesRealBoot, buildRealBoot } = await import("./gltf");
  if (usesRealBoot(spec.model, spec.config)) {
    try {
      return await buildRealBoot(spec.config as BootConfig);
    } catch (e) {
      console.warn("[KANCHA] No se pudo cargar el guayo real, uso el procedural", e);
    }
  }
  return buildModel(spec);
}

export function toSpec(model: string, config: unknown): ModelSpec {
  return { model, config } as ModelSpec;
}
