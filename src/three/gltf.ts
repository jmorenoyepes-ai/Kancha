"use client";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { BagConfig, BallConfig, BootConfig, BottleConfig, GloveConfig, JerseyConfig, ShortsConfig, SockConfig } from "./types";
import { jerseyBack, jerseyFront, jerseyTrim, shortsCanvas, socksCanvas } from "./garments";
import { canvasTexture, makeCanvas } from "./util";
import type { ExplodePart } from "./models";
import { shade } from "./util";

// ── Cargador compartido (un solo fetch por modelo) ──
let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<THREE.Group>>();

export function loadModel(url: string) {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => {
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        // la textura base es una máscara de datos, no un color: sin conversión sRGB
        if (mat.map) mat.map.colorSpace = THREE.NoColorSpace;
        // geometría y texturas se comparten entre todas las variantes: no se liberan al desmontar una
        m.geometry.userData.shared = true;
        for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) if (t) t.userData.shared = true;
      });
      return g.scene;
    });
    cache.set(url, p);
  }
  return p;
}

// ── Material recoloreable ──
// La textura base guarda regiones: R = zona clara, G = detalles, B = luminancia del tejido (×2).
// El shader pinta cada región con el color de la variante y conserva el relieve del material.
export type RegionColors = { light: string; dark: string; detail: string };

export function recolorMaterial(base: THREE.MeshStandardMaterial, colors: RegionColors) {
  const mat = base.clone();
  mat.color.set("#ffffff");
  const uLight = { value: new THREE.Color(colors.light) };
  const uDark = { value: new THREE.Color(colors.dark) };
  const uDetail = { value: new THREE.Color(colors.detail) };
  // cuánto pesa el sombreado horneado del canal azul (1 = tal cual; menos = superficie más pareja)
  const uShade = { value: 1 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLight = uLight;
    shader.uniforms.uDark = uDark;
    shader.uniforms.uDetail = uDetail;
    shader.uniforms.uShade = uShade;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLight;\nuniform vec3 uDark;\nuniform vec3 uDetail;\nuniform float uShade;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec4 kMask = texture2D( map, vMapUv );
          vec3 kColor = mix( uDark, uLight, kMask.r );
          kColor = mix( kColor, uDetail, kMask.g );
          diffuseColor.rgb *= kColor * mix( 1.0, kMask.b * 2.0, uShade );
        #endif`,
      );
  };
  // cada combinación de colores comparte programa; los uniforms cambian por material
  mat.customProgramCacheKey = () => "kancha-recolor";
  mat.userData.colors = { uLight, uDark, uDetail, uShade };
  return mat;
}

const solid = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });

// ── Guayo real ──
export const BOOT_URL = "/models/boot.glb";

const PART_INFO: Record<string, { label: string; detail: string; offset: [number, number, number] }> = {
  tongue: { label: "Lengüeta", detail: "Malla acolchada que no roza", offset: [0.15, 0.85, 0] },
  laces: { label: "Cordones", detail: "Planos, encerados, no se aflojan", offset: [0, 0.58, 0] },
  lining: { label: "Forro interior", detail: "Espuma que se ajusta al tobillo", offset: [0, 1.2, 0] },
  upper: { label: "Capellada", detail: "Tejido de una pieza que se ajusta como una media", offset: [0, 0, 0] },
  heel: { label: "Talonera", detail: "Refuerzo que sujeta el talón", offset: [-0.32, 0.12, 0] },
  sole: { label: "Suela con tacos", detail: "13 tacos cónicos para girar sin trabarse", offset: [0, -0.7, 0] },
};

/** Clona el guayo real y lo pinta con los colores de la variante */
export async function buildRealBoot(cfg: BootConfig) {
  const template = await loadModel(BOOT_URL);
  const g = template.clone(true);
  const dark = (c: string, k = -0.3) => shade(c, k);
  const colorsFor = (role: string): RegionColors | null => {
    switch (role) {
      // en el modelo la capellada es oscura con cruces claras: la base lleva el color principal
      case "upper":
      case "tongue":
        return { light: dark(cfg.upper, 0.14), dark: cfg.upper, detail: cfg.accent };
      case "heel":
        return { light: cfg.accent, dark: cfg.upper, detail: cfg.accent };
      case "laces":
        return { light: cfg.laces, dark: dark(cfg.laces, -0.2), detail: cfg.laces };
      case "lining":
        return { light: "#2b2f2d", dark: "#151816", detail: "#2b2f2d" };
      case "sole":
        return { light: cfg.sole, dark: dark(cfg.sole, -0.32), detail: cfg.accent };
      default:
        return null;
    }
  };
  // el rol de cada pieza sale del nombre del nodo (se conserva siempre, a diferencia de los materiales)
  const ROLES = new Set(["upper", "tongue", "laces", "heel", "lining", "sole", "stitches"]);
  const roleOf = (o: THREE.Object3D | null): string | null => (o ? (ROLES.has(o.name) ? o.name : roleOf(o.parent)) : null);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const role = roleOf(m);
    const matName = (m.material as THREE.Material).name;
    if (role === "stitches") {
      m.material = solid(matName === "stitch_b" ? "#121413" : cfg.accent, 0.8);
      return;
    }
    const colors = role ? colorsFor(role) : null;
    if (colors) {
      const mat = recolorMaterial(m.material as THREE.MeshStandardMaterial, colors);
      mat.normalScale.set(0.35, 0.35); // relieve sutil
      mat.envMapIntensity = 0.55; // menos reflejo del entorno
      m.material = mat;
    }
  });

  // piezas para la vista explosionada (nodos con nombre de rol)
  const parts: ExplodePart[] = [];
  const stitches = g.getObjectByName("stitches");
  for (const [role, info] of Object.entries(PART_INFO)) {
    const obj = g.getObjectByName(role);
    if (!obj) continue;
    parts.push({ object: obj, offset: new THREE.Vector3(...info.offset), label: info.label, detail: info.detail });
  }
  // las costuras viajan con la capellada
  const upper = g.getObjectByName("upper");
  if (stitches && upper) upper.attach(stitches);
  g.userData.parts = parts;
  return g;
}

// guayos de terreno firme y de sintética usan el modelo real; los tenis siguen procedurales
export const usesRealBoot = (model: string, config: unknown) => {
  const kind = (config as BootConfig | undefined)?.kind;
  return model === "boot" && (kind === "boot" || kind === "turf");
};

// ── Accesorios reales: balones, guantes, bolso y termo ──
const MODEL_URL = { balls: "/models/balls.glb", glove: "/models/glove.glb", bag: "/models/bag.glb", bottle: "/models/bottle.glb", kit: "/models/kit.glb", sneaker: "/models/sneaker.glb" };

/** Copia un nodo del modelo base (comparte geometría) dentro de un grupo nuevo */
async function cloneNode(url: string, name?: string) {
  const template = await loadModel(url);
  const src = name ? template.getObjectByName(name) : template;
  if (!src) throw new Error(`No existe el nodo ${name} en ${url}`);
  const g = new THREE.Group();
  const c = src.clone(true);
  c.position.set(0, 0, 0);
  g.add(c);
  return g;
}

const eachMesh = (g: THREE.Object3D, fn: (m: THREE.Mesh, mat: THREE.MeshStandardMaterial) => void) =>
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) fn(m, m.material as THREE.MeshStandardMaterial);
  });

function painted(base: THREE.MeshStandardMaterial, color: string, roughness?: number, metalness?: number) {
  const mat = base.clone();
  mat.color.set(color);
  if (roughness !== undefined) mat.roughness = roughness;
  if (metalness !== undefined) mat.metalness = metalness;
  return mat;
}

async function buildRealBall(cfg: BallConfig) {
  const basket = cfg.kind === "basket";
  const g = await cloneNode(MODEL_URL.balls, basket ? "basket" : "soccer");
  eachMesh(g, (m, mat) => {
    const seam = cfg.seam ?? shade(cfg.secondary, 0.1);
    if (mat.name === "primary") m.material = painted(mat, cfg.primary, basket ? 0.7 : 0.42);
    else if (mat.name === "secondary") m.material = painted(mat, cfg.secondary, 0.48);
    else if (mat.name === "seam") m.material = painted(mat, basket ? cfg.secondary : seam, 0.6);
  });
  return g;
}

async function buildRealGlove(cfg: GloveConfig) {
  const g = await cloneNode(MODEL_URL.glove);
  eachMesh(g, (m, mat) => {
    const r = recolorMaterial(mat, { light: cfg.palm, dark: cfg.back, detail: cfg.accent });
    r.normalScale.set(0.6, 0.6);
    r.envMapIntensity = 0.6;
    m.material = r;
  });
  return g;
}

async function buildRealBag(cfg: BagConfig) {
  const g = await cloneNode(MODEL_URL.bag);
  eachMesh(g, (m, mat) => {
    if (mat.name === "body") {
      const r = recolorMaterial(mat, { light: cfg.body, dark: shade(cfg.body, -0.55), detail: cfg.accent });
      r.envMapIntensity = 0.45;
      m.material = r;
    } else if (mat.name === "strap") m.material = painted(mat, cfg.accent, 0.8, 0);
    else if (mat.name === "metal") m.material = painted(mat, "#b9bcb8", 0.32, 0.9);
  });
  return g;
}

async function buildRealBottle(cfg: BottleConfig) {
  const g = await cloneNode(MODEL_URL.bottle);
  eachMesh(g, (m, mat) => {
    if (mat.name === "body") m.material = painted(mat, cfg.body, 0.28, 0.75);
    else if (mat.name === "cap") m.material = painted(mat, cfg.cap, 0.35, 0.6);
    else if (mat.name === "sleeve") m.material = painted(mat, cfg.cap, 0.85, 0);
  });
  return g;
}

// ── Uniforme real (camiseta, pantaloneta, medias): se pinta con lienzos proyectados de frente y de espalda ──
type Painter = (ctx: CanvasRenderingContext2D, S: number) => void;
function fabric(paint: Painter, sheen: number, roughness: number) {
  const S = 1024;
  const { c, ctx } = makeCanvas(S);
  paint(ctx, S);
  const map = canvasTexture(c);
  map.flipY = false; // las coordenadas del .glb tienen el origen arriba
  return new THREE.MeshPhysicalMaterial({
    map,
    roughness,
    sheen: sheen * 0.5,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color("#d8d2c4"),
    side: THREE.DoubleSide,
  });
}

async function buildGarment(node: string, front: Painter, back: Painter, trim: string, o: { sheen?: number; roughness?: number } = {}) {
  const g = await cloneNode(MODEL_URL.kit, node);
  const sheen = o.sheen ?? 0.6, roughness = o.roughness ?? 0.75;
  const mats = { front: fabric(front, sheen, roughness), back: fabric(back, sheen, roughness) };
  const trimMat = new THREE.MeshPhysicalMaterial({ color: trim, roughness: 0.8, sheen: 0.3, sheenColor: new THREE.Color("#d8d2c4"), side: THREE.DoubleSide });
  eachMesh(g, (m, mat) => {
    m.material = mat.name === "front" ? mats.front : mat.name === "back" ? mats.back : trimMat;
  });
  return g;
}

const buildRealJersey = (cfg: JerseyConfig) =>
  buildGarment(
    "jersey",
    (ctx, S) => jerseyFront(ctx, S, cfg, false),
    (ctx, S) => jerseyBack(ctx, S, cfg, false),
    jerseyTrim(cfg),
    { sheen: cfg.retro ? 0.3 : 0.7, roughness: cfg.retro ? 0.9 : 0.7 },
  );
const buildRealShorts = (cfg: ShortsConfig) =>
  buildGarment("shorts", (ctx, S) => shortsCanvas(ctx, S, cfg, false), (ctx, S) => shortsCanvas(ctx, S, cfg, true), cfg.stripe);
const buildRealSocks = (cfg: SockConfig) =>
  buildGarment("socks", (ctx, S) => socksCanvas(ctx, S, cfg, false), (ctx, S) => socksCanvas(ctx, S, cfg, true), cfg.stripe, { sheen: 0.4, roughness: 0.9 });

// ── Tenis ──
// Bota de baloncesto: modelo real (sneaker.glb). Tenis bajos (running, microfútbol): el guayo real con los
// tacos aplanados, que queda como una suela continua.
// "Aro High" se guardó en la base de datos antes de existir kind "high": se reconoce por sus colores.
const isHighTop = (cfg: BootConfig) => cfg.kind === "high" || (cfg.kind === "sneaker" && cfg.upper === "#f4f1ea" && cfg.sole === "#7a1f2b");

async function buildRealHighTop(cfg: BootConfig) {
  const g = await cloneNode(MODEL_URL.sneaker);
  eachMesh(g, (m, mat) => {
    if (mat.name === "upper") {
      // el acolchado interior queda pegado a la capellada: la capellada gana los empates de profundidad
      const up = painted(mat, cfg.upper, 0.55);
      up.polygonOffset = true;
      up.polygonOffsetFactor = -2;
      up.polygonOffsetUnits = -2;
      m.material = up;
    } else if (mat.name === "lining") m.material = painted(mat, shade(cfg.upper, -0.12), 0.8);
    else if (mat.name === "sole") m.material = painted(mat, cfg.sole, 0.6);
    else if (mat.name === "lace") m.material = painted(mat, cfg.laces, 0.75);
  });
  return g;
}

const flatSoles = new Map<string, THREE.BufferGeometry>();
/** Aplana los tacos: todo lo que está por debajo del plano de la planta sube hasta ese plano */
function flattenStuds(geo: THREE.BufferGeometry) {
  let flat = flatSoles.get(geo.uuid);
  if (flat) return flat;
  flat = geo.clone();
  const pos = flat.getAttribute("position") as THREE.BufferAttribute;
  // la geometría puede venir cuantizada (enteros normalizados): se pasa a float antes de moverla
  const f = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) f.set([pos.getX(i), pos.getY(i), pos.getZ(i)], i * 3);
  flat.setAttribute("position", new THREE.BufferAttribute(f, 3));
  flat.deleteAttribute("normal");
  flat.computeBoundingBox();
  const { min, max } = flat.boundingBox!;
  const cut = min.y + (max.y - min.y) * 0.34; // los tacos ocupan el tercio de abajo de la suela
  for (let i = 0; i < pos.count; i++) if (f[i * 3 + 1] < cut) f[i * 3 + 1] = cut;
  flat.computeVertexNormals();
  flat.computeBoundingBox();
  flat.computeBoundingSphere();
  flat.userData.shared = true;
  flatSoles.set(geo.uuid, flat);
  return flat;
}

async function buildRealLowShoe(cfg: BootConfig) {
  const g = await buildRealBoot(cfg);
  const sole = g.getObjectByName("sole");
  sole?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.geometry = flattenStuds(m.geometry);
  });
  delete g.userData.parts; // sin vista explosionada: los textos hablan de tacos
  return g;
}

/** Modelo real para un producto, o null si ese tipo sigue siendo procedural */
export async function buildRealModel(model: string, config: unknown): Promise<THREE.Group | null> {
  if (usesRealBoot(model, config)) return buildRealBoot(config as BootConfig);
  if (model === "sneaker" || (model === "boot" && (config as BootConfig).kind === "high")) {
    const cfg = config as BootConfig;
    return isHighTop(cfg) ? buildRealHighTop(cfg) : buildRealLowShoe(cfg);
  }
  switch (model) {
    case "ball": {
      const kind = (config as BallConfig).kind;
      return kind === "volley" ? null : buildRealBall(config as BallConfig);
    }
    case "glove": return buildRealGlove(config as GloveConfig);
    case "bag": return buildRealBag(config as BagConfig);
    case "bottle": return buildRealBottle(config as BottleConfig);
    case "jersey": return buildRealJersey(config as JerseyConfig);
    case "shorts": return buildRealShorts(config as ShortsConfig);
    case "sock": return buildRealSocks(config as SockConfig);
    default: return null;
  }
}

/** Separa el par de guantes en izquierdo y derecho (para las manos del arquero en el juego) */
export async function loadGlovePair(cfg: GloveConfig) {
  const g = await buildRealGlove(cfg);
  const mesh = g.getObjectByProperty("isMesh", true) as THREE.Mesh;
  const geo = mesh.geometry;
  const pos = geo.getAttribute("position");
  const idx = geo.getIndex();
  const count = idx ? idx.count : pos.count;
  const sides: number[][] = [[], []];
  for (let i = 0; i < count; i += 3) {
    const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
    const cx = pos.getX(a) + pos.getX(b) + pos.getX(c);
    sides[cx < 0 ? 0 : 1].push(a, b, c);
  }
  return sides.map((tri) => {
    const part = geo.clone();
    // la malla viene cuantizada (enteros normalizados): se pasa a float antes de moverla, o se recorta
    for (const name of ["position", "normal"]) {
      const a = part.getAttribute(name);
      if (!a) continue;
      const out = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
      part.setAttribute(name, new THREE.Float32BufferAttribute(out, 3));
    }
    part.setIndex(tri);
    // la caja se mide solo con los vértices de este guante (el atributo sigue teniendo los del par)
    const p = part.getAttribute("position");
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const i of tri) box.expandByPoint(v.fromBufferAttribute(p, i));
    const center = box.getCenter(new THREE.Vector3());
    part.translate(-center.x, -center.y, -center.z);
    part.boundingBox = box.translate(center.negate());
    const m = new THREE.Mesh(part, mesh.material);
    m.castShadow = true;
    return m;
  }) as [THREE.Mesh, THREE.Mesh];
}
