// Analiza un OBJ: grupos, caras, rango de UV (tiles UDIM) y tamaño
import fs from "node:fs";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";

const file = process.argv[2];
const group = new OBJLoader().parse(fs.readFileSync(file, "utf8"));
group.traverse((o) => {
  if (!o.isMesh) return;
  const g = o.geometry;
  const pos = g.attributes.position, uv = g.attributes.uv;
  let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
  if (uv) for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); umin = Math.min(umin, u); umax = Math.max(umax, u); vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); }
  g.computeBoundingBox();
  const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const mats = Array.isArray(o.material) ? o.material.map((m) => m.name).join("+") : o.material.name;
  console.log(`${o.name.padEnd(42)} tris=${String(pos.count / 3).padStart(6)} uv=[${umin.toFixed(2)},${umax.toFixed(2)}]x[${vmin.toFixed(2)},${vmax.toFixed(2)}] size=${s.toArray().map((x) => x.toFixed(1)).join("/")} center=${c.toArray().map((x) => x.toFixed(1)).join("/")} mat=${mats} groups=${g.groups.length}`);
});
