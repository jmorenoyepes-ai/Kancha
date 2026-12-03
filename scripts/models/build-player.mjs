// Convierte el futbolista descargado (OBJ de Daz/Cinema 4D, en pose A) en public/models/player.glb con esqueleto.
//
// El OBJ no trae huesos, pero cada grupo es una parte del cuerpo (lShldrBend, lForearmBend, lHand…).
// Con eso se arma un esqueleto simple y se calculan los pesos de cada vértice:
//  - cada vértice pertenece al hueso de su grupo
//  - cerca de una articulación se mezcla con el hueso vecino (0,5 / 0,5 justo en la unión), así doblar
//    codos y rodillas no abre grietas
// Las articulaciones salen de los vértices que comparten dos grupos (la "costura" entre partes).
//
// La ropa (camiseta, pantaloneta, medias, guayos) usa una máscara de regiones recoloreable, como el guayo.
//
// Uso: node scripts/models/build-player.mjs <obj> <carpeta TEXTURES>
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { Document, NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { prune, reorder, simplifyPrimitive, weld, dedup, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const OBJ = process.argv[2];
const TEX = process.argv[3];
const OUT = process.argv[4] || "public/models/player.glb";
const S = 0.01; // centímetros → metros

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

// ── Esqueleto ────────────────────────────────────────────────
const BONES = [
  ["hips", null],
  ["spine", "hips"],
  ["chest", "spine"],
  ["neck", "chest"],
  ["head", "neck"],
  ["lUpperArm", "chest"],
  ["lForearm", "lUpperArm"],
  ["lHand", "lForearm"],
  ["rUpperArm", "chest"],
  ["rForearm", "rUpperArm"],
  ["rHand", "rForearm"],
  ["lThigh", "hips"],
  ["lShin", "lThigh"],
  ["lFoot", "lShin"],
  ["rThigh", "hips"],
  ["rShin", "rThigh"],
  ["rFoot", "rShin"],
];
const BI = Object.fromEntries(BONES.map(([n], i) => [n, i]));
const PARENT = BONES.map(([, p]) => (p ? BI[p] : -1));
const CHILDREN = BONES.map((_, i) => PARENT.map((p, j) => (p === i ? j : -1)).filter((j) => j >= 0));
// radio de mezcla en cada articulación (cm)
const RADIUS = { hips: 0, spine: 9, chest: 9, neck: 4, head: 4, UpperArm: 6, Forearm: 7, Hand: 3.5, Thigh: 9, Shin: 10, Foot: 4.5 };
const radius = (b) => RADIUS[b] ?? RADIUS[b.slice(1)] ?? 5;

function boneOf(group) {
  const g = group.replace(/\d+$/, "");
  const side = /^[lr][A-Z]/.test(g) ? g[0] : "";
  const rest = side ? g.slice(1) : g;
  if (side) {
    if (/^(Thumb|Index|Mid|Ring|Pinky|Carpal|Hand)/.test(rest)) return side + "Hand";
    if (/^Forearm/.test(rest)) return side + "Forearm";
    if (/^Shldr/.test(rest)) return side + "UpperArm";
    if (/^Thigh/.test(rest)) return side + "Thigh";
    if (/^Shin/.test(rest)) return side + "Shin";
    if (/^(Foot|Toe|Metatarsal|BigToe|SmallToe)/.test(rest)) return side + "Foot";
    if (/^Eye/.test(rest)) return "head";
    return "chest"; // clavícula, pectoral
  }
  if (/^abdomen/.test(g)) return "spine";
  if (/^pelvis/.test(g)) return "hips";
  if (/^neck/.test(g)) return "neck";
  if (/^(head|lowerJaw|tongue|upperJaw)/.test(g) || g === "") return "head";
  return "chest";
}

// ── 1. Leer el OBJ conservando índices compartidos ──────────
console.log("Leyendo OBJ…");
const text = fs.readFileSync(OBJ, "utf8");
const V = [], T = [];
const faces = []; // { v:[], t:[], bone, part, tile }
let layer = "", bone = "head", mtl = "", group = "";
for (const line of text.split(/\r?\n/)) {
  const c = line.charCodeAt(0);
  if (c === 118 /* v */) {
    const p = line.split(/\s+/);
    if (p[0] === "v") V.push(+p[1] * S, +p[2] * S, +p[3] * S);
    else if (p[0] === "vt") T.push(+p[1], +p[2]);
  } else if (c === 103 /* g */) {
    const p = line.trim().split(/\s+/);
    layer = p[1] ?? "";
    group = p[2] ?? "";
    bone = boneOf(group);
  } else if (line.startsWith("usemtl")) mtl = line.split(/\s+/)[1];
  else if (c === 102 /* f */) {
    const p = line.trim().split(/\s+/).slice(1);
    const v = [], t = [];
    for (const k of p) {
      const [a, b] = k.split("/");
      v.push(+a < 0 ? V.length / 3 + +a : +a - 1);
      t.push(+b < 0 ? T.length / 2 + +b : +b - 1);
    }
    faces.push({ v, t, bone: BI[bone], layer, mtl, group });
  }
}
console.log(`  ${V.length / 3} vértices, ${faces.length} caras`);

// parte (primitiva) de cada cara: el cuerpo usa tiles UDIM (u entero = textura)
const SKIN_TILES = ["face", "torso", "legs", "arms", "mouth", "eyes", "eyes"];
function partOf(f) {
  if (f.layer === "EYELASHES") return null; // pestañas: necesitan transparencia, no se ven a distancia
  // piel tapada del todo por la camiseta o la pantaloneta: se quita para que no se asome al simplificar
  if (f.layer === "BASE" && COVERED.test(f.group)) return null;
  if (f.layer === "SHIRT") return "shirt";
  if (f.layer === "SHORTS") return "shorts";
  if (f.layer === "SOCKS") return "socks";
  if (f.layer === "SHOES") return "shoes";
  const tile = Math.floor(Math.min(...f.t.map((i) => T[i * 2])));
  return SKIN_TILES[tile] ?? "torso";
}

const COVERED = /^(abdomen|chest|[lr]Pectoral|pelvis)/;
// piel parcialmente tapada (hombros, brazos, muslos, cuello): se mete 6 mm hacia adentro
const TUCKED = /^([lr]Collar|[lr]ShldrBend|neckLower|[lr]ThighBend)/;
const VN = new Float32Array(V.length);
for (const f of faces) {
  if (f.layer !== "BASE") continue;
  const [a, b, c] = f.v.map((i) => i * 3);
  const e1 = [V[b] - V[a], V[b + 1] - V[a + 1], V[b + 2] - V[a + 2]];
  const e2 = [V[c] - V[a], V[c + 1] - V[a + 1], V[c + 2] - V[a + 2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  for (const i of f.v) for (let k = 0; k < 3; k++) VN[i * 3 + k] += n[k];
}
// solo se mete la piel que de verdad queda debajo de la tela (a menos de 3 cm de un vértice de ropa):
// antes se metía todo el grupo, y en la rodilla (ThighBend, sin ropa encima) se abría una costura con la pierna
const CLOTH_CELL = 0.03;
const cloth = new Set();
for (const f of faces)
  if (f.layer === "SHIRT" || f.layer === "SHORTS")
    for (const i of f.v) cloth.add(`${Math.floor(V[i * 3] / CLOTH_CELL)},${Math.floor(V[i * 3 + 1] / CLOTH_CELL)},${Math.floor(V[i * 3 + 2] / CLOTH_CELL)}`);
const underCloth = (i) => {
  const cx = Math.floor(V[i * 3] / CLOTH_CELL), cy = Math.floor(V[i * 3 + 1] / CLOTH_CELL), cz = Math.floor(V[i * 3 + 2] / CLOTH_CELL);
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (cloth.has(`${cx + x},${cy + y},${cz + z}`)) return true;
  return false;
};
const tucked = new Set();
for (const f of faces) if (f.layer === "BASE" && TUCKED.test(f.group)) for (const i of f.v) if (underCloth(i)) tucked.add(i);
for (const i of tucked) {
  const l = Math.hypot(VN[i * 3], VN[i * 3 + 1], VN[i * 3 + 2]) || 1;
  for (let k = 0; k < 3; k++) V[i * 3 + k] -= (VN[i * 3 + k] / l) * 0.006;
}

// ── 2. Articulaciones: centro de los vértices compartidos entre un hueso y su padre ──
const vBones = Array.from({ length: V.length / 3 }, () => new Set());
for (const f of faces) if (f.layer === "BASE") for (const i of f.v) vBones[i].add(f.bone);
const acc = BONES.map(() => [0, 0, 0, 0]);
const all = BONES.map(() => [0, 0, 0, 0]);
for (let i = 0; i < vBones.length; i++) {
  for (const b of vBones[i]) {
    all[b][0] += V[i * 3]; all[b][1] += V[i * 3 + 1]; all[b][2] += V[i * 3 + 2]; all[b][3]++;
    const p = PARENT[b];
    if (p >= 0 && vBones[i].has(p)) {
      acc[b][0] += V[i * 3]; acc[b][1] += V[i * 3 + 1]; acc[b][2] += V[i * 3 + 2]; acc[b][3]++;
    }
  }
}
const center = (a) => [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
// Si la malla viene cortada en la articulación (rodilla, cadera: sin vértices compartidos), la articulación
// es el centro de los vértices del hijo que quedan a menos de 1,5 cm de algún vértice del padre.
// Sin esto caía en el centro del hueso entero y la pierna se doblaba a mitad de la canilla, abriendo la costura.
const NEAR_CELL = 0.015;
const byBone = BONES.map(() => new Map());
for (let i = 0; i < vBones.length; i++)
  for (const b of vBones[i]) {
    const k = `${Math.floor(V[i * 3] / NEAR_CELL)},${Math.floor(V[i * 3 + 1] / NEAR_CELL)},${Math.floor(V[i * 3 + 2] / NEAR_CELL)}`;
    let c = byBone[b].get(k);
    if (!c) byBone[b].set(k, (c = []));
    c.push(i);
  }
// pares de vértices que se tocan a través del corte: después se les da el mismo peso para que no se abra
const SEAM = new Map();
function seam(b) {
  const p = PARENT[b];
  const out = [0, 0, 0, 0];
  if (p < 0) return out;
  for (const cell of byBone[b].values())
    for (const i of cell) {
      const cx = Math.floor(V[i * 3] / NEAR_CELL), cy = Math.floor(V[i * 3 + 1] / NEAR_CELL), cz = Math.floor(V[i * 3 + 2] / NEAR_CELL);
      let hit = false;
      for (let x = -1; x <= 1 && !hit; x++)
        for (let y = -1; y <= 1 && !hit; y++)
          for (let z = -1; z <= 1 && !hit; z++)
            for (const j of byBone[p].get(`${cx + x},${cy + y},${cz + z}`) ?? [])
              if ((V[i * 3] - V[j * 3]) ** 2 + (V[i * 3 + 1] - V[j * 3 + 1]) ** 2 + (V[i * 3 + 2] - V[j * 3 + 2]) ** 2 < NEAR_CELL * NEAR_CELL) {
                hit = true;
                SEAM.set(i, [b, p]);
                SEAM.set(j, [b, p]);
                break;
              }
      if (hit) {
        out[0] += V[i * 3]; out[1] += V[i * 3 + 1]; out[2] += V[i * 3 + 2]; out[3]++;
      }
    }
  return out;
}
const JOINT = BONES.map(([name], b) => {
  if (acc[b][3] >= 12) return center(acc[b]);
  const near = seam(b);
  if (near[3] >= 12) return center(near);
  if (acc[b][3]) return center(acc[b]);
  if (all[b][3]) return center(all[b]);
  throw new Error(`Sin vértices para el hueso ${name}`);
});
// el de la cadera va al centro de la pelvis
JOINT[BI.hips] = center(all[BI.hips]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
// eje de cada hueso: hacia su primer hijo, o hacia el centro de sus vértices en las puntas (mano, pie, cabeza)
const AXIS = BONES.map((_, b) => norm(sub(CHILDREN[b].length ? JOINT[CHILDREN[b][0]] : center(all[b]), JOINT[b])));
AXIS[BI.head] = [0, 1, 0];
for (const [n] of BONES) console.log(`  ${n.padEnd(10)} ${JOINT[BI[n]].map((x) => (x * 100).toFixed(1).padStart(7)).join(" ")}`);

function weightsFor(pos, b) {
  const near = (j) => Math.hypot(...sub(pos, JOINT[j])) < radius(BONES[j][0]) * S * 2.5;
  // lado del hijo: se mezcla con el padre al acercarse a su articulación
  const p = PARENT[b];
  if (p >= 0 && b !== BI.hips && near(b)) {
    const d = dot(sub(pos, JOINT[b]), AXIS[b]) / (radius(BONES[b][0]) * S);
    const t = Math.min(1, Math.max(0, d));
    if (t < 1) return [[b, 0.5 + 0.5 * t], [p, 0.5 - 0.5 * t]];
  }
  // lado del padre: se mezcla con el hijo cuya articulación está cerca
  for (const k of CHILDREN[b]) {
    if (!near(k)) continue;
    const d = dot(sub(pos, JOINT[k]), AXIS[k]) / (radius(BONES[k][0]) * S);
    if (d < 0 && d > -1) return [[b, 0.5 - 0.5 * d], [k, 0.5 + 0.5 * d]];
  }
  return [[b, 1]];
}

// ── 2b. Pesos de la piel; la ropa copia los del vértice de piel más cercano ──
// (los grupos de la ropa no coinciden con los del cuerpo: una manga puede venir en "lCollar" y quedarse
//  pegada al pecho mientras el brazo baja; copiando la piel de debajo, la tela sigue exactamente al brazo)
const skinW = new Map();
for (const f of faces)
  if (f.layer === "BASE")
    for (const vi of f.v) if (!skinW.has(vi)) skinW.set(vi, weightsFor([V[vi * 3], V[vi * 3 + 1], V[vi * 3 + 2]], f.bone));
// los dos lados de un corte (rodilla, cadera) se mueven igual: mitad padre, mitad hijo
for (const [vi, [b, p]] of SEAM) skinW.set(vi, [[b, 0.5], [p, 0.5]]);
const CELL = 0.03;
const grid = new Map();
const cellKey = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
for (const vi of skinW.keys()) {
  const k = cellKey(V[vi * 3], V[vi * 3 + 1], V[vi * 3 + 2]);
  let c = grid.get(k);
  if (!c) grid.set(k, (c = []));
  c.push(vi);
}
function nearestSkin(pos) {
  const cx = Math.floor(pos[0] / CELL), cy = Math.floor(pos[1] / CELL), cz = Math.floor(pos[2] / CELL);
  for (let r = 1; r < 6; r++) {
    let best = -1, bd = Infinity;
    for (let x = cx - r; x <= cx + r; x++)
      for (let y = cy - r; y <= cy + r; y++)
        for (let z = cz - r; z <= cz + r; z++)
          for (const vi of grid.get(`${x},${y},${z}`) ?? []) {
            const d = (V[vi * 3] - pos[0]) ** 2 + (V[vi * 3 + 1] - pos[1]) ** 2 + (V[vi * 3 + 2] - pos[2]) ** 2;
            if (d < bd) (bd = d), (best = vi);
          }
    if (best >= 0) return best;
  }
  return -1;
}

// ── 3. Primitivas: vértices únicos por (posición, uv) dentro de cada parte ──
const parts = new Map();
for (const f of faces) {
  const part = partOf(f);
  if (!part) continue;
  const tile = f.layer === "BASE" ? Math.floor(Math.min(...f.t.map((i) => T[i * 2]))) : 0;
  let P = parts.get(part);
  if (!P) parts.set(part, (P = { map: new Map(), pos: [], uv: [], j: [], w: [], idx: [] }));
  const ids = f.v.map((vi, k) => {
    const key = vi * 1e7 + f.t[k];
    let id = P.map.get(key);
    if (id === undefined) {
      id = P.pos.length / 3;
      P.map.set(key, id);
      const pos = [V[vi * 3], V[vi * 3 + 1], V[vi * 3 + 2]];
      P.pos.push(...pos);
      P.uv.push(T[f.t[k] * 2] - tile, 1 - T[f.t[k] * 2 + 1]);
      let ws;
      if (f.layer === "BASE") ws = skinW.get(vi);
      else {
        const n = nearestSkin(pos);
        ws = n >= 0 ? skinW.get(n) : weightsFor(pos, f.bone);
      }
      P.j.push(ws[0][0], ws[1]?.[0] ?? 0, 0, 0);
      P.w.push(ws[0][1], ws[1]?.[1] ?? 0, 0, 0);
    }
    return id;
  });
  for (let k = 1; k < ids.length - 1; k++) P.idx.push(ids[0], ids[k], ids[k + 1]);
}

// ── 4. Texturas ──────────────────────────────────────────────
const tex = (n) => path.join(TEX, n);
const photo = (file, size) => sharp(file).resize(size, size).removeAlpha().webp({ quality: 84 }).toBuffer();
async function regionMask(file, size, classify, blur = 6) {
  const { data, info } = await sharp(file).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const lum = Buffer.alloc(n);
  for (let i = 0, k = 0; k < n; i += 3, k++) lum[k] = Math.round(0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]);
  const blurred = await sharp(lum, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(blur).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(n * 3);
  for (let i = 0, k = 0; k < n; i += 3, k++) {
    const [light, accent] = classify(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    const ratio = Math.min(1.6, Math.max(0.6, (lum[k] + 10) / (blurred[k] + 10)));
    out[i] = Math.round(Math.min(1, Math.max(0, light)) * 255);
    out[i + 1] = Math.round(Math.min(1, Math.max(0, accent)) * 255);
    out[i + 2] = Math.round(ratio * 127.5);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 88 }).toBuffer();
}
const whiteness = (r, g, b) => (Math.min(r, g, b) - 0.35) * 2.5;
const greyness = (r, g, b) => (Math.min(r, g, b) - 0.2) * 3;

const TEXTURES = {
  face: () => photo(tex("FACE.jpg"), 1024),
  torso: () => photo(tex("TORSO.jpg"), 512),
  legs: () => photo(tex("LEGS.jpg"), 512),
  arms: () => photo(tex("ARMS.jpg"), 1024),
  mouth: () => photo(tex("MOUTH.jpg"), 256),
  eyes: () => photo(tex("EYES.jpg"), 256),
  // camiseta: azul = color base (oscuro en la máscara), blanco (mangas, cuello, escudo) = zona clara
  shirt: () => regionMask(tex("SHIRT.jpg"), 1024, (r, g, b) => [whiteness(r, g, b), 0]),
  shorts: () => regionMask(tex("SHORTS DIFFUSE.jpg"), 512, (r, g, b) => [greyness(r, g, b), 0]),
  socks: () => regionMask(tex("SOCKS.jpg"), 512, (r, g, b) => [whiteness(r, g, b), 0]),
  shoes: () => regionMask(tex("SHOES DIFFUSE.jpg"), 512, (r, g, b) => [whiteness(r, g, b), 0]),
};
const ROUGH = { face: 0.62, torso: 0.62, legs: 0.62, arms: 0.62, mouth: 0.4, eyes: 0.15, shirt: 0.82, shorts: 0.75, socks: 0.9, shoes: 0.5 };
// cuánto se simplifica cada parte (la ropa trae muchísima densidad)
const RATIO = { face: 0.35, torso: 0.3, legs: 0.55, arms: 0.35, mouth: 0.5, eyes: 0.5, shirt: 0.12, shorts: 0.2, socks: 0.4, shoes: 0.12 };

// ── 5. Documento glTF con piel ───────────────────────────────
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene("player");
const root = doc.createNode("player");
scene.addChild(root);

const jointNodes = BONES.map(([name], b) => {
  const p = PARENT[b];
  const t = p >= 0 ? sub(JOINT[b], JOINT[p]) : JOINT[b];
  return doc.createNode(name).setTranslation(t);
});
jointNodes.forEach((n, b) => (PARENT[b] >= 0 ? jointNodes[PARENT[b]].addChild(n) : root.addChild(n)));
const ibm = new Float32Array(BONES.length * 16);
BONES.forEach((_, b) => {
  const [x, y, z] = JOINT[b];
  ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1], b * 16);
});
const skin = doc
  .createSkin("rig")
  .setSkeleton(jointNodes[0])
  .setInverseBindMatrices(doc.createAccessor().setType("MAT4").setArray(ibm).setBuffer(buffer));
jointNodes.forEach((n) => skin.addJoint(n));

const mesh = doc.createMesh("player");
for (const [part, P] of parts) {
  const image = await TEXTURES[part]();
  const texture = doc.createTexture(part).setImage(image).setMimeType("image/webp");
  const mat = doc.createMaterial(part).setBaseColorTexture(texture).setRoughnessFactor(ROUGH[part]).setMetallicFactor(0);
  const prim = doc
    .createPrimitive()
    .setMaterial(mat)
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(new Float32Array(P.pos)).setBuffer(buffer))
    .setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(new Float32Array(P.uv)).setBuffer(buffer))
    .setAttribute("JOINTS_0", doc.createAccessor().setType("VEC4").setArray(new Uint8Array(P.j)).setBuffer(buffer))
    .setAttribute("WEIGHTS_0", doc.createAccessor().setType("VEC4").setArray(new Float32Array(P.w)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(P.idx)).setBuffer(buffer));
  mesh.addPrimitive(prim);
  console.log(`  ${part.padEnd(7)} ${P.pos.length / 3} vértices, ${P.idx.length / 3} triángulos`);
}
const body = doc.createNode("body").setMesh(mesh).setSkin(skin);
root.addChild(body);

console.log("Simplificando…");
await doc.transform(weld());
for (const prim of mesh.listPrimitives()) {
  const ratio = RATIO[prim.getMaterial().getName()] ?? 0.3;
  simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: 0.004 });
}
// normales suaves después de simplificar
for (const prim of mesh.listPrimitives()) {
  const pos = prim.getAttribute("POSITION").getArray();
  const idx = prim.getIndices().getArray();
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) n[v + k] += fn[k];
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  prim.setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(n).setBuffer(buffer));
}

doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
doc.createExtension(EXTTextureWebP).setRequired(true);
await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.TEXTURE] }), reorder({ encoder: MeshoptEncoder }), quantize(), prune());
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
await io.write(OUT, doc);
const tris = mesh.listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
console.log(`✓ ${OUT}  ${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB  ${tris} triángulos`);
