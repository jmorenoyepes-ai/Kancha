"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildModelAsync, displayRotation, normalize, toSpec } from "@/three/models";
import { ensureFonts } from "@/three/util";

/** Iluminación de estudio sin descargas (RoomEnvironment + PMREM) */
export function StudioEnv({ intensity = 0.55 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
}

export function useFontsReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensureFonts().then(() => setReady(true));
  }, []);
  return ready;
}

/** Construye un modelo de producto (usa el .glb real si existe; memoizado por config) */
export function useProductModel(model: string, config: Record<string, unknown> | object, size = 2) {
  const ready = useFontsReady();
  const key = model + JSON.stringify(config);
  const [obj, setObj] = useState<THREE.Object3D | null>(null);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    buildModelAsync(toSpec(model, config)).then((g) => alive && setObj(normalize(g, size)));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, size]);
  return obj;
}

export function ProductMesh({ model, config, size = 2, rotation }: { model: string; config: object; size?: number; rotation?: [number, number, number] }) {
  const obj = useProductModel(model, config, size);
  if (!obj) return null;
  return (
    <group rotation={rotation ?? displayRotation(model)}>
      <primitive object={obj} />
    </group>
  );
}

/** Césped con franjas y líneas de cal. Con `box` dibuja el área de un arco (z de la línea de gol y hacia dónde va la cancha) */
export function Pitch({ y = -1.6, box }: { y?: number; box?: { z: number; dir: 1 | -1 } }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? "#0f3a20" : "#123f24";
      ctx.fillRect(0, (i * 1024) / 16, 1024, 1024 / 16);
    }
    // ruido de césped
    const img = ctx.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 18;
      img.data[i] += n;
      img.data[i + 1] += n;
      img.data[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = "rgba(242,232,213,0.75)";
    ctx.lineWidth = 6;
    if (box) {
      // 1024 px = 40 m; el plano va de z = -24 (arriba del lienzo) a z = 16
      const M = 1024 / 40;
      const X = (x: number) => (x + 20) * M;
      const Z = (z: number) => (box.z + z * box.dir + 24) * M;
      ctx.lineWidth = 0.12 * M;
      ctx.beginPath();
      ctx.moveTo(0, Z(0));
      ctx.lineTo(1024, Z(0));
      ctx.stroke();
      ctx.strokeRect(X(-9.16), Math.min(Z(0), Z(5.5)), 18.32 * M, 5.5 * M); // área chica
      ctx.strokeRect(X(-20.16), Math.min(Z(0), Z(16.5)), 40.32 * M, 16.5 * M); // área grande
      ctx.fillStyle = "rgba(242,232,213,0.8)";
      ctx.beginPath();
      ctx.arc(X(0), Z(11), 0.2 * M, 0, Math.PI * 2);
      ctx.fill();
      // medialuna: la parte del círculo de 9,15 m que queda fuera del área
      const a = Math.acos(5.5 / 9.15);
      const mid = box.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      ctx.beginPath();
      ctx.arc(X(0), Z(11), 9.15 * M, mid - a, mid + a);
      ctx.stroke();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    }
    ctx.strokeRect(80, 80, 864, 864);
    ctx.beginPath();
    ctx.moveTo(80, 512);
    ctx.lineTo(944, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 512, 120, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 512, 8, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(242,232,213,0.8)";
    ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box?.z, box?.dir]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, y, -4]} receiveShadow>
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
}

const beamVert = /* glsl */ `
  varying float vY;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vY = uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const beamFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vY;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    float rim = pow(abs(dot(vN, vView)), 1.6);
    float a = smoothstep(0.0, 1.0, vY) * rim * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

/** Reflector: poste lejano con panel brillante y haz volumétrico */
export function Floodlight({ position, target = [0, -1.6, 0], color = "#fff3d6", opacity = 0.16 }: { position: [number, number, number]; target?: [number, number, number]; color?: string; opacity?: number }) {
  const ref = useRef<THREE.Group>(null);
  const len = useMemo(() => new THREE.Vector3(...position).distanceTo(new THREE.Vector3(...target)), [position, target]);
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } }), [color, opacity]);
  useEffect(() => {
    ref.current?.lookAt(...target);
  }, [target]);
  return (
    <group position={position}>
      {/* panel de luces */}
      <mesh>
        <boxGeometry args={[1.6, 0.9, 0.15]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <group ref={ref}>
        <mesh position={[0, 0, len / 2]} rotation-x={-Math.PI / 2}>
          <coneGeometry args={[len * 0.32, len, 48, 1, true]} />
          <shaderMaterial
            vertexShader={beamVert}
            fragmentShader={beamFrag}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Polvo flotando en la luz */
export function Dust({ count = 380, spread = 14 }: { count?: number; spread?: number }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * 7 - 1.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread - 3;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count, spread]);
  useFrame((_, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y += dt * 0.012;
    ref.current.position.y = Math.sin(performance.now() * 0.0002) * 0.15;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.035} color="#f6e7c4" transparent opacity={0.55} depthWrite={false} sizeAttenuation />
    </points>
  );
}

/** Hook: ¿el elemento está en pantalla? (para pausar el render) */
export function useInView<T extends Element>(margin = "200px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}
