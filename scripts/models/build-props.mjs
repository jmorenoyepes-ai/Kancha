// Convierte los modelos descargados (balones, guantes, bolso, termo) en .glb livianos y recoloreables.
//
//  - Simplifica las mallas con meshoptimizer y comprime geometría (EXT_meshopt_compression) y texturas (WebP)
//  - Quita logos y textos de marcas reales (el catálogo es de una marca ficticia)
//  - Donde hay textura, genera una "máscara de regiones" como la del guayo: R = zona clara, G = acento,
//    B = detalle de luminancia (×2). El shader de src/three/gltf.ts pinta cada región con el color de la variante.
//
// Uso: node scripts/models/build-props.mjs <carpeta con los modelos extraídos> [ball|glove|bag|bottle ...]
// La carpeta debe contener: Balones/source/*.glb, Guantes/source/model.glb, Bolso/source/*.glb, Termo/*.glb
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { prune, reorder, quantize, simplifyPrimitive, weld, dedup } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier, MeshoptDecoder } from "meshoptimizer";

const SRC = process.argv[2] ?? "apoyo/3d";
const ONLY = new Set(process.argv.slice(3));
const OUT = "public/models";

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

const firstGlb = (dir) => {
  const d = path.join(SRC, dir);
  const f = fs.readdirSync(d).find((n) => n.endsWith(".glb"));
  if (!f) throw new Error(`No hay .glb en ${d}`);
  return path.join(d, f);
};

const tris = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3, 0);

async function simplifyAll(doc, ratio, error = 0.001) {
  await doc.transform(weld());
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error });
}

async function finish(doc, name) {
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  if (doc.getRoot().listTextures().length) doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }), reorder({ encoder: MeshoptEncoder }), quantize(), prune());
  const out = path.join(OUT, `${name}.glb`);
  await io.write(out, doc);
  console.log(`✓ ${out}  ${(fs.statSync(out).size / 1024 / 1024).toFixed(2)} MB  ${tris(doc) | 0} triángulos`);
}

/** Máscara de regiones a partir de una textura de color */
async function regionMask(buf, size, classify, blur = 8) {
  const { data, info } = await sharp(buf).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const lum = Buffer.alloc(n);
  for (let i = 0, k = 0; k < n; i += 3, k++) lum[k] = Math.round(0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]);
  const blurred = await sharp(lum, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(blur).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(n * 3);
  for (let i = 0, k = 0; k < n; i += 3, k++) {
    const [light, accent, keepDetail = 1] = classify(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
    const ratio = (lum[k] + 8) / (blurred[k] + 8);
    const detail = 1 + (Math.min(1.7, Math.max(0.5, ratio)) - 1) * keepDetail;
    out[i] = Math.round(Math.min(1, Math.max(0, light)) * 255);
    out[i + 1] = Math.round(Math.min(1, Math.max(0, accent)) * 255);
    out[i + 2] = Math.round(detail * 127.5);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 88 }).toBuffer();
}
const shrink = (buf, size, q = 85) => sharp(buf).resize(size, size).webp({ quality: q }).toBuffer();
const sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

// ── Balones: fútbol (paneles blanco/negro) y baloncesto (naranja + líneas) ──
async function ball() {
  const doc = await io.read(firstGlb("Balones/source"));
  const root = doc.getRoot();
  for (const node of root.listNodes()) {
    if (node.getName().startsWith("Balon_futbol")) node.setName("soccer");
    else if (node.getName() === "Sphere") node.setName("basket");
  }
  const rename = { "White.001": "primary", "Black.001": "secondary", Orangeball: "primary", Blacklines: "seam" };
  for (const m of root.listMaterials()) {
    const n = rename[m.getName()];
    if (n) m.setName(n);
    m.setRoughnessFactor(0.55).setMetallicFactor(0);
  }
  // el de fútbol tiene paneles biselados con mucha densidad: se reduce más
  await doc.transform(weld());
  for (const node of root.listNodes()) {
    const ratio = node.getName() === "soccer" ? 0.35 : 0.6;
    for (const p of node.getMesh()?.listPrimitives() ?? []) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.0005 });
  }
  await finish(doc, "balls");
}

// ── Guantes de arquero: textura negra con blancos y amarillo ──
async function glove() {
  const doc = await io.read(path.join(SRC, "Guantes/source/model.glb"));
  const root = doc.getRoot();
  const mat = root.listMaterials()[0];
  mat.setName("glove");
  const base = mat.getBaseColorTexture();
  base.setImage(
    await regionMask(base.getImage(), 1024, (r, g, b) => {
      const s = sat(r, g, b);
      const yellow = (Math.min(r, g) - b - 0.18) * 3; // detalles amarillos → acento
      const white = (Math.min(r, g, b) - 0.45) * 2.4 * (1 - Math.min(1, s * 3)); // zonas blancas → palma/zona clara
      return [white, yellow];
    }),
  ).setMimeType("image/webp");
  for (const t of [mat.getNormalTexture(), mat.getMetallicRoughnessTexture(), mat.getOcclusionTexture()])
    if (t && t !== base) t.setImage(await shrink(t.getImage(), 1024, 88)).setMimeType("image/webp");
  for (const n of root.listNodes()) if (n.getMesh()) n.setName("glove");
  await simplifyAll(doc, 0.09, 0.002);
  await finish(doc, "glove");
}

/** Pinta el logo y la etiqueta blancos (más un borde de 3 px) con el rojo del cuerpo, antes de sacar la máscara */
async function eraseLogo(buf, size) {
  const { data, info } = await sharp(buf).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const white = Buffer.alloc(n);
  for (let i = 0, k = 0; k < n; i += 3, k++) white[k] = Math.min(data[i], data[i + 1], data[i + 2]) > 110 ? 255 : 0;
  const grown = await sharp(white, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(3).extractChannel(0).raw().toBuffer();
  for (let i = 0, k = 0; k < n; i += 3, k++)
    if (grown[k] > 8) {
      data[i] = 204;
      data[i + 1] = 8;
      data[i + 2] = 40;
    }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
}

// ── Bolso deportivo: textura roja (cuerpo) con paneles oscuros; se borra el logo blanco ──
async function bag() {
  const doc = await io.read(firstGlb("Bolso/source"));
  const root = doc.getRoot();
  for (const m of root.listMaterials()) {
    const tex = m.getBaseColorTexture();
    if (tex && tex.getImage().byteLength > 500_000) {
      m.setName("body");
      tex.setImage(
        await regionMask(
          await eraseLogo(tex.getImage(), 2048),
          2048,
          (r, g, b) => [(r - Math.max(g, b) - 0.15) * 2.5, 0],
          6,
        ),
      ).setMimeType("image/webp");
      m.setRoughnessFactor(0.85).setMetallicFactor(0);
    } else if (m.getName() === "Material.001") m.setName("metal"); // cierres y argollas
    else m.setName("strap"); // reatas y ribetes
    // la oclusión y la rugosidad traen horneado el contorno del logo: se descartan
    m.setOcclusionTexture(null);
    m.setMetallicRoughnessTexture(null);
  }
  for (const n of root.listNodes()) if (n.getMesh()) n.setName("bag");
  await simplifyAll(doc, 0.3, 0.001);
  await finish(doc, "bag");
}

// ── Termo: se quitan el logo y los textos; cuerpo y tapa recoloreables ──
async function bottle() {
  const doc = await io.read(firstGlb("Termo"));
  const root = doc.getRoot();
  for (const n of root.listNodes()) {
    const name = n.getName();
    if (/^Text|^[0-9a-f]{24}/.test(name)) {
      n.dispose();
      continue;
    }
  }
  const rename = { Termo: "body", Tapa: "cap", "Termo.001": "sleeve", Black: "trim", hora: "display", Base: "base" };
  for (const m of root.listMaterials()) if (rename[m.getName()]) m.setName(rename[m.getName()]);
  await finish(doc, "bottle");
}

const jobs = { ball, glove, bag, bottle };
for (const [name, fn] of Object.entries(jobs)) if (!ONLY.size || ONLY.has(name)) await fn();
