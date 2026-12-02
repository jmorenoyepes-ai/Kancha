"use client";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildModelAsync, displayRotation, disposeObject, normalize, toSpec } from "./models";
import { ensureFonts } from "./util";

/**
 * Un único renderizador fuera de pantalla que convierte cada producto en una imagen.
 * Evita tener decenas de contextos WebGL en el catálogo.
 */
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
const cache = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

function setup() {
  if (renderer) return true;
  try {
    const canvas = document.createElement("canvas");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return false;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(640, 640, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight("#fff4e0", 2.4);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight("#bfe8ff", 1.6);
  rim.position.set(-4, 2, -3);
  const fill = new THREE.HemisphereLight("#f2e8d5", "#0b1a12", 0.6);
  scene.add(key, rim, fill);
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.15, 5.4);
  camera.lookAt(0, 0, 0);
  return true;
}

// ── caché persistente en IndexedDB: cada render se hace una sola vez por navegador ──
const DB_VERSION_KEY = "kancha-renders-v10";
let dbp: Promise<IDBDatabase | null> | null = null;
function db() {
  if (!dbp)
    dbp = new Promise((res) => {
      try {
        const r = indexedDB.open(DB_VERSION_KEY, 1);
        r.onupgradeneeded = () => r.result.createObjectStore("r");
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch {
        res(null);
      }
    });
  return dbp;
}
async function idbGet(key: string): Promise<Blob | null> {
  const d = await db();
  if (!d) return null;
  return new Promise((res) => {
    const q = d.transaction("r").objectStore("r").get(key);
    q.onsuccess = () => res((q.result as Blob) ?? null);
    q.onerror = () => res(null);
  });
}
async function idbSet(key: string, blob: Blob) {
  const d = await db();
  if (!d) return;
  d.transaction("r", "readwrite").objectStore("r").put(blob, key);
}

export function snapshot(model: string, config: unknown, opts: { rotation?: [number, number, number] } = {}): Promise<string> {
  const key = model + JSON.stringify(config) + JSON.stringify(opts.rotation ?? null);
  const hit = cache.get(key);
  if (hit) return hit;
  const job = idbGet(key).then((stored) => {
    if (stored) return URL.createObjectURL(stored);
    return render(model, config, opts, key);
  });
  cache.set(key, job);
  return job;
}

function render(model: string, config: unknown, opts: { rotation?: [number, number, number] }, key: string): Promise<string> {
  return (queue = queue.then(async () => {
    await ensureFonts();
    if (!setup() || !renderer || !scene || !camera) return "";
    const obj = normalize(await buildModelAsync(toSpec(model, config)), model === "ball" ? 1.8 : 2.15);
    obj.rotation.set(...(opts.rotation ?? displayRotation(model)));
    scene.add(obj);
    renderer.render(scene, camera);
    const blob: Blob | null = await new Promise((r) => renderer!.domElement.toBlob(r, "image/webp", 0.9));
    scene.remove(obj);
    disposeObject(obj);
    if (!blob) return "";
    idbSet(key, blob);
    return URL.createObjectURL(blob);
  })) as Promise<string>;
}
