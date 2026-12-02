"use client";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { BootConfig } from "./types";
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
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLight = uLight;
    shader.uniforms.uDark = uDark;
    shader.uniforms.uDetail = uDetail;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLight;\nuniform vec3 uDark;\nuniform vec3 uDetail;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
          vec4 kMask = texture2D( map, vMapUv );
          vec3 kColor = mix( uDark, uLight, kMask.r );
          kColor = mix( kColor, uDetail, kMask.g );
          diffuseColor.rgb *= kColor * kMask.b * 2.0;
        #endif`,
      );
  };
  // cada combinación de colores comparte programa; los uniforms cambian por material
  mat.customProgramCacheKey = () => "kancha-recolor";
  mat.userData.colors = { uLight, uDark, uDetail };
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
