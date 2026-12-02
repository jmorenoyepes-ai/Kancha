// Convierte el guayo descargado (OBJ + texturas UDIM de Maya) en public/models/boot.glb listo para la web.
//
//  - Usa solo el pie derecho y conserva cada pieza con su rol (capellada, suela, cordones…)
//  - Convierte los tiles UDIM 1001/1002 en texturas normales de glTF
//  - Genera una "máscara de regiones" recoloreable: R = zona clara (amarillo), G = detalles (azul),
//    B = detalle de luminancia (tejido, relieve). Así cada variante se pinta en tiempo real.
//  - Simplifica la malla (meshoptimizer) y comprime geometría (EXT_meshopt_compression) y texturas (WebP)
//
// Uso: node scripts/models/build-boot.mjs <carpeta del modelo>
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { Document, NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, prune, reorder, simplify, weld, quantize } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const SRC = process.argv[2] ?? "apoyo/3d/Guayos";
const TEX = path.join(SRC, "_tex");
const OUT = "public/models/boot.glb";
const TEX_SIZE = 2048;

const ROLE = (name) => {
  if (/Upper/.test(name)) return "upper";
  if (/Tongue/.test(name)) return "tongue";
  if (/Lace/.test(name)) return "laces";
  if (/Heelcap/.test(name)) return "heel";
  if (/Lining/.test(name)) return "lining";
  if (/Sole/.test(name)) return "sole";
  if (/Stitch/.test(name)) return "stitches";
  return null;
};
// cuánto se simplifica cada pieza (1 = intacta)
const RATIO = { upper: 1, tongue: 1, laces: 1, heel: 1, lining: 1, sole: 0.55, stitches: 0.07 };

// ── 1. Texturas ───────────────────────────────────────────────
async function regionMask(file) {
  const img = sharp(file).resize(TEX_SIZE, TEX_SIZE).removeAlpha();
  const { data, info } = await img.clone().raw().toBuffer({ resolveWithObject: true });
  // detalle = filtro paso alto de la luminancia (tejido y relieve), igual en zonas claras y oscuras
  const lumBuf = Buffer.alloc(info.width * info.height);
  for (let i = 0, k = 0; i < data.length; i += 3, k++) lumBuf[k] = Math.round(0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]);
  const blurred = await sharp(lumBuf, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(10).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0, j = 0, k = 0; i < data.length; i += 3, j += 3, k++) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const light = Math.min(1, Math.max(0, (Math.min(r, g) - b - 0.12) * 2.2)); // amarillo
    const blue = Math.min(1, Math.max(0, (b - Math.max(r, g) + 0.05) * 3)); // detalles azules
    const detail = Math.min(1.8, Math.max(0.45, (lumBuf[k] + 8) / (blurred[k] + 8)));
    out[j] = Math.round(light * 255);
    out[j + 1] = Math.round(blue * 255);
    out[j + 2] = Math.round(detail * 127.5);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 88 }).toBuffer();
}
const normalMap = (file) => sharp(file).resize(TEX_SIZE, TEX_SIZE).removeAlpha().webp({ quality: 90 }).toBuffer();
async function roughMap(file) {
  // glTF: metallicRoughness → G = rugosidad, B = metal (0)
  const { data, info } = await sharp(file).resize(TEX_SIZE, TEX_SIZE).greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0; i < data.length; i++) {
    out[i * 3] = 255;
    out[i * 3 + 1] = Math.round(150 + data[i] * 0.4); // más mate: cuero sintético, no plástico
    out[i * 3 + 2] = 0;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 85 }).toBuffer();
}

console.time("texturas");
const tiles = {};
for (const t of ["1001", "1002"]) {
  tiles[t] = {
    mask: await regionMask(path.join(TEX, `Right_Shoe/Shoe_R_BaseColor.${t}.png`)),
    normal: await normalMap(path.join(TEX, `Shoe_Normal.${t}.png`)),
    rough: await roughMap(path.join(TEX, `Shoe_Roughness.${t}.png`)),
  };
}
console.timeEnd("texturas");

// ── 2. Geometría ──────────────────────────────────────────────
console.time("obj");
const group = new OBJLoader().parse(fs.readFileSync(path.join(SRC, "Soccer_Shoe_OBJ.obj"), "utf8"));
console.timeEnd("obj");
const parts = [];
group.traverse((o) => {
  if (!o.isMesh || !/Soccer_Shoe_R/.test(o.name)) return;
  const role = ROLE(o.name);
  if (!role || o.geometry.attributes.position.count === 0) return;
  parts.push({ role, geometry: o.geometry, mats: Array.isArray(o.material) ? o.material.map((m) => m.name) : [o.material.name] });
});

// centrar, escalar (largo = 2.6) y girar para que la punta mire a +X
const box = new THREE.Box3();
parts.forEach((p) => box.expandByObject(new THREE.Mesh(p.geometry)));
const center = box.getCenter(new THREE.Vector3());
const len = box.getSize(new THREE.Vector3()).z;
const m = new THREE.Matrix4()
  .makeRotationY(Math.PI / 2)
  .multiply(new THREE.Matrix4().makeScale(2.6 / len, 2.6 / len, 2.6 / len))
  .multiply(new THREE.Matrix4().makeTranslation(-center.x, -center.y, -center.z));

const doc = new Document();
const buffer = doc.createBuffer();
const webp = doc.createExtension(EXTTextureWebP).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
void webp;
const texCache = {};
const tex = (tile, kind) =>
  (texCache[tile + kind] ??= doc.createTexture(`${kind}_${tile}`).setImage(new Uint8Array(tiles[tile][kind])).setMimeType("image/webp"));

const scene = doc.createScene("guayo");
const root = doc.createNode("guayo");
scene.addChild(root);

for (const p of parts) {
  const g = p.geometry.clone().applyMatrix4(m);
  if (!g.attributes.normal) g.computeVertexNormals();
  const mesh = doc.createMesh(p.role);
  const pos = g.attributes.position.array, nor = g.attributes.normal.array;
  const uvAttr = g.attributes.uv;
  let tile = "1001";
  let uv = null;
  if (uvAttr) {
    uv = new Float32Array(uvAttr.array);
    let mean = 0;
    for (let i = 0; i < uvAttr.count; i++) mean += uvAttr.getX(i);
    mean /= uvAttr.count;
    const shift = Math.floor(mean);
    tile = String(1001 + shift);
    for (let i = 0; i < uvAttr.count; i++) {
      uv[i * 2] -= shift;
      uv[i * 2 + 1] = 1 - uv[i * 2 + 1]; // glTF tiene el origen de UV arriba
    }
  }
  const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
  for (const gr of groups) {
    const s = gr.start, c = gr.count;
    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(pos.slice(s * 3, (s + c) * 3)).setBuffer(buffer))
      .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(nor.slice(s * 3, (s + c) * 3)).setBuffer(buffer));
    if (uv) prim.setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(uv.slice(s * 2, (s + c) * 2)).setBuffer(buffer));
    const matName = p.role === "stitches" ? `stitch_${/Black/.test(p.mats[gr.materialIndex] ?? "") ? "b" : "a"}` : `${p.role}@${tile}`;
    const mat = doc.createMaterial(matName).setRoughnessFactor(1).setMetallicFactor(0);
    if (uv) {
      mat.setBaseColorTexture(tex(tile, "mask")).setNormalTexture(tex(tile, "normal")).setMetallicRoughnessTexture(tex(tile, "rough"));
    }
    prim.setMaterial(mat);
    mesh.addPrimitive(prim);
  }
  root.addChild(doc.createNode(p.role).setMesh(mesh));
}

// ── 3. Optimizar ──────────────────────────────────────────────
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
console.time("optimizar");
// dedup sin materiales: cada pieza conserva el suyo aunque sean idénticos
await doc.transform(weld(), dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }));
for (const mesh of doc.getRoot().listMeshes()) {
  const ratio = RATIO[mesh.getName()] ?? 1;
  if (ratio < 1) {
    // simplificar solo esta malla
    const tmp = doc.getRoot().listMeshes().filter((x) => x !== mesh);
    void tmp;
    for (const prim of mesh.listPrimitives()) {
      const { simplifyPrimitive } = await import("@gltf-transform/functions");
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: 0.002 });
    }
  }
}
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize(), prune());
console.timeEnd("optimizar");

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
await io.write(OUT, doc);
const tris = doc.getRoot().listMeshes().reduce((a, me) => a + me.listPrimitives().reduce((b, pr) => b + (pr.getIndices()?.getCount() ?? 0) / 3, 0), 0);
console.log(`✔ ${OUT}: ${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB · ${Math.round(tris)} triángulos · piezas: ${doc.getRoot().listMeshes().map((x) => x.getName()).join(", ")}`);
void simplify;
