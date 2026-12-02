// Convierte el tenis de baloncesto (exportado desde el .blend con scripts/models/blender/sneaker.py)
// en public/models/sneaker.glb: un solo zapato, sin hilos de costura ni logo, con materiales por zona
// (upper, lining, sole, lace) para recolorearlo por producto, orientado igual que el guayo (talón en -x).
//
// Uso: node scripts/models/build-sneaker.mjs <sneaker-raw.glb>
import fs from "node:fs";
import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { clearNodeTransform, dedup, flatten, getBounds, join, prune, quantize, reorder, simplifyPrimitive, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const SRC = process.argv[2];
if (!SRC) throw new Error("Falta el .glb exportado desde Blender");
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(SRC);
const root = doc.getRoot();

// nombres de material sin sufijos de Blender (sole.002 → sole)
for (const m of root.listMaterials()) {
  const n = m.getName().replace(/\.\d+$/, "");
  m.setName(n).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(n === "sole" ? 0.6 : 0.7);
}
// un material por zona
const byName = new Map();
for (const m of root.listMaterials()) {
  const keep = byName.get(m.getName());
  if (!keep) byName.set(m.getName(), m);
  else {
    for (const p of root.listMeshes().flatMap((x) => x.listPrimitives())) if (p.getMaterial() === m) p.setMaterial(keep);
    m.dispose();
  }
}

// transformaciones aplicadas a los vértices y todo unido en una malla por material
await doc.transform(flatten());
for (const n of root.listNodes()) if (n.getMesh()) clearNodeTransform(n); // escala/rotación de cada pieza aplicada a sus vértices
await doc.transform(join({ keepNamed: false }), weld());

const tf = (fn) => {
  for (const p of root.listMeshes().flatMap((x) => x.listPrimitives())) {
    for (const sem of ["POSITION", "NORMAL"]) {
      const a = p.getAttribute(sem);
      if (!a) continue;
      const v = [];
      for (let i = 0; i < a.getCount(); i++) a.setElement(i, fn(a.getElement(i, v), sem));
    }
  }
};

// centrado, largo de 2.6 (como el guayo) y talón en -x
let b = getBounds(root.listScenes()[0]);
const len = b.max[0] - b.min[0];
const s = 2.6 / len;
const c = b.min.map((m, i) => (m + b.max[i]) / 2);
tf(([x, y, z], sem) => (sem === "NORMAL" ? [x, y, z] : [(x - c[0]) * s, (y - c[1]) * s, (z - c[2]) * s]));
let hiNeg = -1e9, hiPos = -1e9;
for (const p of root.listMeshes().flatMap((x) => x.listPrimitives())) {
  const a = p.getAttribute("POSITION"), v = [];
  for (let i = 0; i < a.getCount(); i++) {
    a.getElement(i, v);
    if (v[0] < 0) hiNeg = Math.max(hiNeg, v[1]);
    else hiPos = Math.max(hiPos, v[1]);
  }
}
if (hiPos > hiNeg) {
  tf(([x, y, z]) => [-x, y, -z]);
  console.log("  girado: el talón quedó en -x");
}

for (const p of root.listMeshes().flatMap((x) => x.listPrimitives())) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: 0.07, error: 0.0015 });
for (const n of root.listNodes()) if (n.getMesh()) n.setName("sneaker");

doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }), reorder({ encoder: MeshoptEncoder }), quantize(), prune());
const out = "public/models/sneaker.glb";
await io.write(out, doc);
b = getBounds(root.listScenes()[0]);
const tris = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
console.log(`✓ ${out}  ${(fs.statSync(out).size / 1024 / 1024).toFixed(2)} MB  ${tris | 0} triángulos  materiales: ${root.listMaterials().map((m) => m.getName()).join(", ")}`);
console.log("  caja", b.min.map((x) => x.toFixed(2)), b.max.map((x) => x.toFixed(2)));
