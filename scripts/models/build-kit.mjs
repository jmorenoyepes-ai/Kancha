// Convierte el uniforme descargado (OBJ de CLO3D: camiseta, pantaloneta y medias en maniquí invisible)
// en public/models/kit.glb, listo para pintar con los diseños de la tienda.
//
//  - Solo se usa la geometría (los pliegues de la tela vienen en la malla). Las texturas originales son de
//    otra selección y traen logos de marca: se descartan.
//  - Cada prenda se parte en frente y espalda según hacia dónde mira cada cara, y recibe coordenadas de
//    textura por proyección plana: el lienzo del frente se "proyecta" de frente y el de la espalda desde atrás
//    (reflejado, para que el nombre se lea bien). Así sirven las mismas funciones de pintura de garments.ts.
//  - Cuello y puños quedan como material aparte ("trim") para pintarlos con el color de los ribetes.
//  - En los extras de cada nodo se guarda dónde cae la prenda dentro del lienzo (unidades -1..1).
//
// Uso: node scripts/models/build-kit.mjs "<carpeta Main Obj>"
import fs from "node:fs";
import path from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { prune, reorder, quantize, simplifyPrimitive, weld, dedup } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from "meshoptimizer";
import { PropertyType } from "@gltf-transform/core";

const SRC = process.argv[2];
if (!SRC) throw new Error("Falta la carpeta 'Main Obj'");
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
await MeshoptDecoder.ready;

/**
 * Prendas. `height` = alto real en metros; `fit` = rectángulo del lienzo (x0, x1, y0, y1 en -1..1, y hacia
 * arriba) donde debe caer la caja de la prenda; se usa escala uniforme, así que manda la dimensión más justa.
 */
const PIECES = [
  {
    name: "jersey",
    file: "Shirt/Shirt.obj",
    height: 0.74,
    // el lienzo de la camiseta (garments.ts): cuello arriba en ~0.92, ruedo abajo en ~-0.95
    fit: { y0: -0.95, y1: 0.93 },
    trim: /^(Collar|Shoulder_Ends)/,
    ratio: 0.12,
  },
  { name: "shorts", file: "Shorts/Short.obj", height: 0.5, fit: { y0: -0.7, y1: 0.7 }, trim: /^Waist/, ratio: 0.15 },
  // medias: vienen en par (una por pierna); cada una se proyecta centrada en su propio eje
  { name: "socks", file: "Socks/Socks.obj", height: 0.52, fit: { y0: -0.92, y1: 0.92 }, trim: /^Upper_Socks/, ratio: 0.2, perLeg: true },
];

function readObj(file) {
  const V = [];
  const faces = []; // [a, b, c, mtl]
  let mtl = "";
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (line.startsWith("v ")) {
      const p = line.split(/\s+/);
      V.push(+p[1], +p[2], +p[3]);
    } else if (line.startsWith("usemtl")) mtl = line.split(/\s+/)[1];
    else if (line.startsWith("f ")) {
      const ids = line.trim().split(/\s+/).slice(1).map((k) => {
        const i = +k.split("/")[0];
        return i < 0 ? V.length / 3 + i : i - 1;
      });
      for (let k = 1; k < ids.length - 1; k++) faces.push([ids[0], ids[k], ids[k + 1], mtl]);
    }
  }
  return { V, faces };
}

const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene("kit");
const mats = Object.fromEntries(
  ["front", "back", "trim"].map((n) => [n, doc.createMaterial(n).setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.75).setMetallicFactor(0).setDoubleSided(true)]),
);

for (const P of PIECES) {
  const { V, faces } = readObj(path.join(SRC, P.file));
  // caja, escala a metros y centro en x/z; el pie de la prenda queda en y = 0
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < V.length; i += 3) for (let k = 0; k < 3; k++) (min[k] = Math.min(min[k], V[i + k])), (max[k] = Math.max(max[k], V[i + k]));
  const s = P.height / (max[1] - min[1]);
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  for (let i = 0; i < V.length; i += 3) {
    V[i] = (V[i] - cx) * s;
    V[i + 1] = (V[i + 1] - min[1]) * s;
    V[i + 2] = (V[i + 2] - cz) * s;
  }
  // en las medias, x se mide desde el centro de cada pierna
  let leg = 0;
  if (P.perLeg) {
    let sum = 0;
    for (let i = 0; i < V.length; i += 3) sum += Math.abs(V[i]);
    leg = sum / (V.length / 3);
  }
  const localX = (x) => (P.perLeg ? x - Math.sign(x) * leg : x);
  let halfW = 0;
  for (let i = 0; i < V.length; i += 3) halfW = Math.max(halfW, Math.abs(localX(V[i])));
  // proyección: metros → unidades del lienzo (escala uniforme según el alto)
  const k = (P.fit.y1 - P.fit.y0) / P.height;
  if (halfW * k > 0.98) console.warn(`  ${P.name}: la prenda se sale de lado del lienzo (${(halfW * k).toFixed(2)})`);
  const toCanvas = (x, y) => [x * k, P.fit.y0 + y * k];

  // orientación: las caras deben mirar hacia afuera (si la mayoría apunta hacia el centro, se invierte el orden)
  {
    let agree = 0;
    for (const [a, b, c] of faces) {
      const e1 = [V[b * 3] - V[a * 3], V[b * 3 + 2] - V[a * 3 + 2], V[b * 3 + 1] - V[a * 3 + 1]];
      const ux = V[b * 3] - V[a * 3], uy = V[b * 3 + 1] - V[a * 3 + 1], uz = V[b * 3 + 2] - V[a * 3 + 2];
      const vx = V[c * 3] - V[a * 3], vy = V[c * 3 + 1] - V[a * 3 + 1], vz = V[c * 3 + 2] - V[a * 3 + 2];
      const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx;
      const mx = (V[a * 3] + V[b * 3] + V[c * 3]) / 3 - (P.perLeg ? Math.sign(V[a * 3]) * 0 : 0);
      const mz = (V[a * 3 + 2] + V[b * 3 + 2] + V[c * 3 + 2]) / 3;
      agree += Math.sign(nz * mz + (P.perLeg ? 0 : nx * mx));
      void e1;
    }
    if (agree < 0) for (const f of faces) [f[1], f[2]] = [f[2], f[1]];
    // el frente de las prendas de CLO mira hacia +z (el escote, más bajo, queda adelante): no se gira.
    // Ojo: el visor de producto gira solo, así que no hay que juzgar el frente por una sola captura.
    console.log(`  ${P.name}: caras ${agree < 0 ? "invertidas" : "bien orientadas"}`);
  }

  // normales suaves por posición (las costuras de CLO duplican vértices)
  const keyOf = (i) => `${V[i * 3].toFixed(5)},${V[i * 3 + 1].toFixed(5)},${V[i * 3 + 2].toFixed(5)}`;
  const weldId = new Map();
  const wid = new Int32Array(V.length / 3);
  for (let i = 0; i < V.length / 3; i++) {
    const key = keyOf(i);
    let id = weldId.get(key);
    if (id === undefined) weldId.set(key, (id = weldId.size));
    wid[i] = id;
  }
  const N = new Float32Array(weldId.size * 3);
  const faceN = faces.map(([a, b, c]) => {
    const e1 = [V[b * 3] - V[a * 3], V[b * 3 + 1] - V[a * 3 + 1], V[b * 3 + 2] - V[a * 3 + 2]];
    const e2 = [V[c * 3] - V[a * 3], V[c * 3 + 1] - V[a * 3 + 1], V[c * 3 + 2] - V[a * 3 + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) for (let q = 0; q < 3; q++) N[wid[v] * 3 + q] += n[q];
    return n;
  });

  // primitivas: frente / espalda / ribetes
  const groups = { front: { pos: [], nrm: [], uv: [], idx: [], map: new Map() }, back: { pos: [], nrm: [], uv: [], idx: [], map: new Map() }, trim: { pos: [], nrm: [], uv: [], idx: [], map: new Map() } };
  faces.forEach(([a, b, c, mtl], fi) => {
    const side = P.trim.test(mtl) ? "trim" : faceN[fi][2] >= 0 ? "front" : "back";
    const G = groups[side];
    const ids = [a, b, c].map((v) => {
      let id = G.map.get(v);
      if (id === undefined) {
        id = G.pos.length / 3;
        G.map.set(v, id);
        const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2];
        G.pos.push(x, y, z);
        const w = wid[v];
        const l = Math.hypot(N[w * 3], N[w * 3 + 1], N[w * 3 + 2]) || 1;
        G.nrm.push(N[w * 3] / l, N[w * 3 + 1] / l, N[w * 3 + 2] / l);
        const lx = localX(x);
        const [u, vv] = toCanvas(side === "back" ? -lx : lx, y);
        G.uv.push(0.5 + u / 2, 0.5 - vv / 2);
      }
      return id;
    });
    G.idx.push(...ids);
  });

  const mesh = doc.createMesh(P.name);
  for (const [side, G] of Object.entries(groups)) {
    if (!G.idx.length) continue;
    const acc = (arr, type, Ctor = Float32Array) => doc.createAccessor().setType(type).setArray(new Ctor(arr)).setBuffer(buffer);
    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", acc(G.pos, "VEC3"))
      .setAttribute("NORMAL", acc(G.nrm, "VEC3"))
      .setAttribute("TEXCOORD_0", acc(G.uv, "VEC2"))
      .setIndices(acc(G.idx, "SCALAR", Uint32Array))
      .setMaterial(mats[side]);
    mesh.addPrimitive(prim);
  }
  const node = doc.createNode(P.name).setMesh(mesh).setExtras({ canvasK: k, fit: P.fit, halfW: halfW * k });
  scene.addChild(node);
  console.log(`  ${P.name}: ${faces.length} caras, ${(halfW * 2).toFixed(2)} m de ancho, ocupa x ±${(halfW * k).toFixed(2)} del lienzo`);
  P.mesh = mesh;
}

// simplificación: la tela de CLO viene muy densa
// (prune conserva las uv aunque los materiales aún no tengan textura: se pintan en el navegador)
await doc.transform(weld());
for (const P of PIECES) for (const prim of P.mesh.listPrimitives()) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: P.ratio, error: 0.0008 });

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }), reorder({ encoder: MeshoptEncoder }), quantize(), prune({ keepAttributes: true }));
const out = "public/models/kit.glb";
await io.write(out, doc);
const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
console.log(`✓ ${out}  ${(fs.statSync(out).size / 1024 / 1024).toFixed(2)} MB  ${tris | 0} triángulos`);
