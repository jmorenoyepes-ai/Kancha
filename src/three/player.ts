"use client";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadGlovePair, loadModel, recolorMaterial } from "./gltf";

// Futbolista real con esqueleto (public/models/player.glb, generado por scripts/models/build-player.mjs).
// Los huesos parten alineados con el mundo (pose A), así que cada pose es una lista de giros simples.

export const PLAYER_URL = "/models/player.glb";

export type Kit = { shirt: string; sleeves: string; shorts: string; socks: string; boots: string; accent: string };

export const BONE_NAMES = [
  "hips", "spine", "chest", "neck", "head",
  "lUpperArm", "lForearm", "lHand", "rUpperArm", "rForearm", "rHand",
  "lThigh", "lShin", "lFoot", "rThigh", "rShin", "rFoot",
] as const;
export type BoneName = (typeof BONE_NAMES)[number];

/** Giros en grados por hueso (x: adelante/atrás, y: torsión, z: lateral) + altura de la cadera */
export type Pose = Partial<Record<BoneName, [number, number, number]>> & { drop?: number };

// La pose A del modelo tiene los brazos a 43° bajo la horizontal.
// Brazo izquierdo = +x del mundo; para bajarlo se gira en z negativo (el derecho, al revés).
export const POSES = {
  idle: {
    lUpperArm: [0, 0, -40], rUpperArm: [0, 0, 40],
    lForearm: [-18, 0, 0], rForearm: [-18, 0, 0],
    spine: [3, 0, 0], head: [-4, 0, 0],
  },
  // arquero listo: casi erguido, rodillas apenas flexionadas, pies separados con las puntas un poco afuera y
  // brazos abiertos y bajos con las palmas al frente. Doblar poco el modelo mantiene parejo el uniforme
  // (agachado y con los brazos recogidos se veía escondido y encogido)
  ready: {
    drop: 0.07,
    spine: [12, 0, 0], head: [-12, 0, 0],
    lThigh: [-22, 10, -10], rThigh: [-22, -10, 10],
    lShin: [36, 0, 10], rShin: [36, 0, -10],
    lFoot: [-14, 0, 0], rFoot: [-14, 0, 0],
    lUpperArm: [-22, 0, 4], rUpperArm: [-22, 0, -4],
    lForearm: [-28, 0, 0], rForearm: [-28, 0, 0],
  },
  // estirada: brazos por encima de la cabeza, una pierna recogida (el lado lo da el giro del cuerpo)
  dive: {
    spine: [0, 0, 0], chest: [-4, 0, 0],
    lUpperArm: [-12, 0, 118], rUpperArm: [-12, 0, -118],
    lForearm: [-8, 0, 0], rForearm: [-8, 0, 0],
    lThigh: [-12, 0, 8], rThigh: [-48, 0, -4],
    lShin: [14, 0, 0], rShin: [70, 0, 0],
  },
  // atajada arriba / celebración: brazos al cielo
  celebrate: {
    lUpperArm: [0, 0, 128], rUpperArm: [0, 0, -128],
    lForearm: [0, 0, 18], rForearm: [0, 0, -18],
    head: [-14, 0, 0], spine: [-6, 0, 0],
  },
  // gol en contra: manos a la cabeza
  dismay: {
    drop: 0.02,
    lUpperArm: [-30, 0, 100], rUpperArm: [-30, 0, -100],
    lForearm: [-120, 0, 0], rForearm: [-120, 0, 0],
    head: [14, 0, 0], spine: [10, 0, 0],
  },
  // remate: pierna derecha atrás (carga) y adelante (golpeo)
  windup: {
    spine: [-8, 18, 0], chest: [0, 10, 0],
    lUpperArm: [-30, 0, 30], rUpperArm: [30, 0, -20],
    lThigh: [-14, 0, 0], lShin: [20, 0, 0],
    rThigh: [36, 0, 0], rShin: [92, 0, 0], rFoot: [24, 0, 0],
  },
  strike: {
    spine: [10, -16, 0], chest: [0, -10, 0],
    lUpperArm: [-20, 0, 52], rUpperArm: [-40, 0, -36],
    lThigh: [-10, 0, 0], lShin: [14, 0, 0],
    rThigh: [-78, 0, 0], rShin: [8, 0, 0], rFoot: [-20, 0, 0],
  },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;

/** Paso de carrera: fase en radianes (cada π cambia de pierna) */
export function runPose(phase: number, amount = 1): Pose {
  const s = Math.sin(phase) * amount;
  const c = Math.max(0, Math.cos(phase)) * amount;
  const c2 = Math.max(0, -Math.cos(phase)) * amount;
  return {
    drop: 0.03 * amount,
    spine: [10 * amount, s * 6, 0],
    lThigh: [-38 * s, 0, 0], rThigh: [38 * s, 0, 0],
    lShin: [20 + 70 * c2, 0, 0], rShin: [20 + 70 * c, 0, 0],
    lUpperArm: [36 * s, 0, -62], rUpperArm: [-36 * s, 0, 62],
    lForearm: [-70, 0, 0], rForearm: [-70, 0, 0],
  };
}

const D = THREE.MathUtils.DEG2RAD;

/** Mezcla varias poses con sus pesos (los giros se suman, no hace falta que los pesos sumen 1) */
export function blend(...items: [Pose, number][]): Pose {
  const out: Pose = { drop: 0 };
  for (const [pose, w] of items) {
    if (w <= 0) continue;
    out.drop = (out.drop ?? 0) + (pose.drop ?? 0) * w;
    for (const b of BONE_NAMES) {
      const r = pose[b];
      if (!r) continue;
      const o = (out[b] ??= [0, 0, 0]);
      o[0] += r[0] * w;
      o[1] += r[1] * w;
      o[2] += r[2] * w;
    }
  }
  return out;
}

export type PlayerRig = {
  object: THREE.Group;
  bones: Record<BoneName, THREE.Bone>;
  rest: Record<BoneName, THREE.Vector3>;
  /** Aplica una pose (en grados) con suavizado: `k` alto = más rápido */
  apply: (pose: Pose, dt?: number, k?: number) => void;
  hands: { left: THREE.Object3D; right: THREE.Object3D };
};

const euler = new THREE.Euler();
const q = new THREE.Quaternion();

export async function loadPlayer(kit: Kit, opts: { gloves?: { palm: string; back: string; accent: string } } = {}): Promise<PlayerRig> {
  const template = await loadModel(PLAYER_URL);
  const object = cloneSkinned(template) as THREE.Group;
  object.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    m.frustumCulled = false; // el esqueleto mueve la malla fuera de su caja original
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
    const next = mats.map((mat) => {
      switch (mat.name) {
        case "shirt": return recolorMaterial(mat, { light: kit.sleeves, dark: kit.shirt, detail: kit.accent });
        case "shorts": return recolorMaterial(mat, { light: kit.accent, dark: kit.shorts, detail: kit.accent });
        case "socks": return recolorMaterial(mat, { light: kit.accent, dark: kit.socks, detail: kit.accent });
        case "shoes": return recolorMaterial(mat, { light: kit.accent, dark: kit.boots, detail: kit.accent });
        default: {
          // piel y ojos: la textura sí es color
          const c = mat.clone();
          if (c.map) c.map.colorSpace = THREE.SRGBColorSpace;
          c.envMapIntensity = 0.5;
          return c;
        }
      }
    });
    m.material = Array.isArray(m.material) ? next : next[0];
  });

  const bones = {} as Record<BoneName, THREE.Bone>;
  const rest = {} as Record<BoneName, THREE.Vector3>;
  for (const n of BONE_NAMES) {
    const b = object.getObjectByName(n) as THREE.Bone;
    bones[n] = b;
    rest[n] = b.position.clone();
  }

  // puntos de agarre en cada mano (los guantes se cuelgan aquí)
  const left = new THREE.Object3D();
  const right = new THREE.Object3D();
  left.position.set(0.075, -0.05, 0.01);
  right.position.set(-0.075, -0.05, 0.01);
  bones.lHand.add(left);
  bones.rHand.add(right);

  if (opts.gloves) {
    const [gl, gr] = await loadGlovePair(opts.gloves);
    // la mano desnuda se encoge dentro del guante (si no, los dedos se asoman por un lado); el punto de agarre
    // compensa la escala para que el guante quede del tamaño real, con el puño en la muñeca
    const HS = 0.3;
    for (const [g, hand, bone, side] of [[gl, left, bones.lHand, 1], [gr, right, bones.rHand, -1]] as const) {
      bone.scale.setScalar(HS);
      // el guante sigue la línea del antebrazo (del codo a la muñeca, sacada del esqueleto): así la muñeca queda
      // recta en vez de quebrada. Los huesos parten alineados con el mundo, así que esa dirección sirve tal cual.
      const d = rest[side === 1 ? "lHand" : "rHand"].clone().normalize();
      hand.position.copy(d).multiplyScalar(0.1 / HS);
      hand.scale.setScalar(1 / HS);
      hand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      // el par viene con los dedos hacia arriba: media vuelta sobre su eje deja las palmas al frente y los pulgares arriba
      const h = g.geometry.boundingBox!.getSize(new THREE.Vector3()).y;
      g.scale.setScalar(0.27 / h);
      g.rotation.set(0, Math.PI, 0);
      hand.add(g);
    }
  }

  const apply = (pose: Pose, dt = 1, k = 12) => {
    const a = dt >= 1 ? 1 : 1 - Math.exp(-k * dt);
    for (const n of BONE_NAMES) {
      const r = pose[n] ?? [0, 0, 0];
      euler.set(r[0] * D, r[1] * D, r[2] * D, "YXZ");
      q.setFromEuler(euler);
      bones[n].quaternion.slerp(q, a);
    }
    const y = rest.hips.y - (pose.drop ?? 0);
    bones.hips.position.y += (y - bones.hips.position.y) * a;
  };
  apply(POSES.idle);
  return { object, bones, rest, apply, hands: { left, right } };
}
