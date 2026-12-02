// Genera los recursos de marca a partir del logo original (fondo blanco).
// Uso: node scripts/brand.mjs <logo-icono.png> <logo-completo.png>
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const [iconSrc, fullSrc] = process.argv.slice(2);
if (!iconSrc || !fullSrc) {
  console.error("Uso: node scripts/brand.mjs <icono.png> <completo.png>");
  process.exit(1);
}
const OUT = "public/brand";
mkdirSync(OUT, { recursive: true });

const CREAM = [242, 232, 213];
const NIGHT = { r: 7, g: 16, b: 11, alpha: 1 };

/** El logo ya es transparente: conserva la opacidad y pasa el azul marino a crema (el verde se conserva) */
async function onDark(src) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (data[i + 3] === 0) continue;
    const green = g > r + 25 && g > b + 15;
    if (!green) {
      data[i] = CREAM[0];
      data[i + 1] = CREAM[1];
      data[i + 2] = CREAM[2];
    }
  }
  return sharp(data, { raw: info }).png().trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 });
}

const icon = await (await onDark(iconSrc)).toBuffer();
const full = await (await onDark(fullSrc)).toBuffer();

await sharp(icon).resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(`${OUT}/kancha-icon.png`);
await sharp(full).resize({ width: 720 }).png().toFile(`${OUT}/kancha-logo.png`);

// Favicon / apple-touch: icono sobre fondo noche redondeado
const tile = async (size, pad) => {
  const inner = await sharp(icon).resize(size - pad * 2, size - pad * 2, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}" fill="#fff"/></svg>`);
  return sharp({ create: { width: size, height: size, channels: 4, background: NIGHT } })
    .composite([{ input: inner, top: pad, left: pad }, { input: mask, blend: "dest-in" }])
    .png();
};
await (await tile(512, 56)).toFile("src/app/icon.png");
await (await tile(180, 20)).toFile("src/app/apple-icon.png");

// Imagen para compartir (Open Graph 1200x630)
const ogLogo = await sharp(full).resize({ height: 420 }).toBuffer();
const meta = await sharp(ogLogo).metadata();
const bg = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="g" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="#173a26"/><stop offset="1" stop-color="#07100b"/></radialGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <text x="600" y="590" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="6" fill="#8bd63a">TIENDA DE FÚTBOL · COLOMBIA</text>
</svg>`);
await sharp(bg)
  .composite([{ input: ogLogo, top: 70, left: Math.round((1200 - (meta.width ?? 400)) / 2) }])
  .jpeg({ quality: 88 })
  .toFile("src/app/opengraph-image.jpg");

console.log("✔ Marca generada: public/brand/*, src/app/icon.png, apple-icon.png, opengraph-image.jpg");
