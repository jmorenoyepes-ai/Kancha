"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { canvasTexture, fontFamily, makeCanvas } from "@/three/util";
import { Floodlight } from "../three/shared";

// Estadio nocturno para los minijuegos: tribunas con público (instanciado), vallas LED, torres de luz
// con focos reales y flashes de celulares. Solo decorado: no toca la lógica de los juegos.

export type CheerRef = React.MutableRefObject<number>; // 0 = tranquilo, 1 = celebrando (decae solo)

const FAN_COLORS = ["#1d6b3c", "#f2e8d5", "#8fd64a", "#111614", "#1f8a4c", "#e8622c", "#2b3a8f", "#f2e8d5", "#7a1f2b"];

function fanGeometry() {
  const body = new THREE.BoxGeometry(0.42, 0.55, 0.26);
  body.translate(0, 0.28, 0);
  const head = new THREE.SphereGeometry(0.12, 8, 6);
  head.translate(0, 0.68, 0);
  const g = mergeGeometries([body.toNonIndexed(), head.toNonIndexed()])!;
  body.dispose();
  head.dispose();
  return g;
}

type StandSpec = { origin: THREE.Vector3; along: THREE.Vector3; facing: number; length: number; rows: number };

/** Tribunas escalonadas + público. Cada tribuna: escalones de concreto y una fila de hinchas por escalón */
function Stands({ specs, cheer }: { specs: StandSpec[]; cheer: CheerRef }) {
  const STEP = 0.55, RISE = 0.42, GAP = 0.56;
  const { fans, steps, count } = useMemo(() => {
    const fans: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    const stepGeos: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    for (const sp of specs) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.facing);
      const back = new THREE.Vector3(0, 0, -1).applyQuaternion(q); // hacia atrás de la tribuna
      for (let r = 0; r < sp.rows; r++) {
        const base = sp.origin.clone().addScaledVector(back, r * STEP).setY(r * RISE);
        // escalón
        const box = new THREE.BoxGeometry(sp.length, RISE, STEP);
        box.applyMatrix4(m.compose(base.clone().addScaledVector(sp.along, 0).setY(r * RISE - RISE / 2), q, s));
        stepGeos.push(box);
        // hinchas (huecos al azar: no está lleno, se ve más real)
        const n = Math.floor(sp.length / GAP);
        for (let i = 0; i < n; i++) {
          if (Math.random() < 0.18) continue;
          const p = base.clone().addScaledVector(sp.along, (i - n / 2) * GAP + (Math.random() - 0.5) * 0.12);
          const sc = 0.9 + Math.random() * 0.2;
          fans.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(sc, sc, sc)));
          // de noche la tribuna queda en penumbra: colores apagados y más oscuros arriba
          const c = new THREE.Color(FAN_COLORS[(Math.random() * FAN_COLORS.length) | 0]);
          const hsl = { h: 0, s: 0, l: 0 };
          c.getHSL(hsl);
          c.setHSL(hsl.h, hsl.s * 0.55, hsl.l * (0.32 + Math.random() * 0.18) * (1 - (r / sp.rows) * 0.45));
          colors.push(c);
        }
      }
    }
    const steps = mergeGeometries(stepGeos.map((g) => g.toNonIndexed()))!;
    stepGeos.forEach((g) => g.dispose());
    return { fans: { mats: fans, colors }, steps, count: fans.length };
  }, [specs]);

  const geo = useMemo(fanGeometry, []);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uCheer: { value: 0 } }), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.uniforms.uCheer = uniforms.uCheer;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uCheer;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float kId = float(gl_InstanceID);
          float kPh = fract(sin(kId * 12.9898) * 43758.5453) * 6.2831;
          // balanceo tranquilo siempre; al celebrar saltan
          transformed.y += sin(uTime * 1.3 + kPh) * 0.015 + max(0.0, sin(uTime * 9.0 + kPh)) * 0.22 * uCheer;
          transformed.x += sin(uTime * 0.9 + kPh) * 0.02;`,
        );
    };
    return m;
  }, [uniforms]);

  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const im = ref.current;
    if (!im) return;
    fans.mats.forEach((mm, i) => {
      im.setMatrixAt(i, mm);
      im.setColorAt(i, fans.colors[i]);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [fans]);
  useFrame((state, dt) => {
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uCheer.value = THREE.MathUtils.damp(uniforms.uCheer.value, cheer.current, 6, dt);
    cheer.current = Math.max(0, cheer.current - dt * 0.35);
  });

  return (
    <group>
      <mesh geometry={steps} receiveShadow>
        <meshStandardMaterial color="#1a201c" roughness={0.95} />
      </mesh>
      <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} />
    </group>
  );
}

/** Flashes de celulares: puntos que titilan sobre las tribunas */
function PhoneFlashes({ count = 260, area }: { count?: number; area: { x: number; z: number; depth: number; height: number } }) {
  const { geo, uniforms } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const side = Math.random();
      if (side < 0.6) {
        pos.set([(Math.random() - 0.5) * area.x * 2, 0.9 + Math.random() * area.height, area.z - Math.random() * area.depth], i * 3);
      } else {
        const sx = side < 0.8 ? -1 : 1;
        pos.set([sx * (area.x + Math.random() * area.depth), 0.9 + Math.random() * area.height, area.z + 6 + Math.random() * 22], i * 3);
      }
      seed[i] = Math.random() * 100;
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    return { geo: g, uniforms: { uTime: { value: 0 } } };
  }, [count, area]);
  useFrame((s) => (uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <points geometry={geo}>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`attribute float seed; uniform float uTime; varying float vA;
          void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
            float on = step(0.82, fract(sin(floor(uTime*1.5 + seed)*78.233)*43758.5453));
            vA = on * (0.6 + 0.4 * sin(uTime*20.0 + seed));
            gl_PointSize = 90.0 / -mv.z; gl_Position = projectionMatrix * mv; }`}
        fragmentShader={`varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d) * vA; gl_FragColor = vec4(vec3(1.0,0.97,0.9), a); }`}
      />
    </points>
  );
}

/** Vallas LED con texto que corre (marca ficticia) */
function LedBoards({ z, width, side = 0 }: { z: number; width: number; side?: number }) {
  const tex = useMemo(() => {
    const msgs = ["KANCHA", "ENVÍOS A TODA COLOMBIA", "KANCHA", "HECHO PARA LA CANCHA", "KANCHA", "DROPS CADA VIERNES"];
    const font = `900 84px ${fontFamily("--font-display")}`;
    const probe = makeCanvas(8, 8).ctx;
    probe.font = font;
    const widths = msgs.map((m) => probe.measureText(m).width + 140);
    const W = Math.ceil(widths.reduce((a, b) => a + b, 0));
    const { c, ctx } = makeCanvas(W, 128);
    ctx.fillStyle = "#07100b";
    ctx.fillRect(0, 0, W, 128);
    ctx.font = font;
    ctx.textBaseline = "middle";
    let x = 0;
    msgs.forEach((m, i) => {
      ctx.fillStyle = i % 2 ? "#f2e8d5" : "#8fd64a";
      ctx.fillText(m, x + 70, 68);
      x += widths[i];
    });
    const t = canvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(width / (W / 128) / 0.9, 1);
    return t;
  }, [width]);
  useFrame((_, dt) => (tex.offset.x = (tex.offset.x + dt * 0.05) % 1));
  const boards = [
    { p: [0, 0.45, z] as const, r: 0, w: width },
    ...(side ? [-1, 1].map((s) => ({ p: [s * side, 0.45, z + 14] as const, r: (-s * Math.PI) / 2, w: 28 })) : []),
  ];
  return (
    <group>
      {boards.map((b, i) => (
        <mesh key={i} position={b.p as unknown as THREE.Vector3Tuple} rotation-y={b.r}>
          <boxGeometry args={[b.w, 0.9, 0.12]} />
          <meshStandardMaterial attach="material" color="#000" emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.85} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Torre de luz: poste, panel brillante, haz volumétrico y un foco real que ilumina la cancha */
function Tower({ position, target, shadow = false }: { position: [number, number, number]; target: [number, number, number]; shadow?: boolean }) {
  const light = useRef<THREE.SpotLight>(null);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    tgt.position.set(...target);
    if (light.current) light.current.target = tgt;
  }, [tgt, target]);
  return (
    <group>
      <primitive object={tgt} />
      <mesh position={[position[0], position[1] / 2, position[2]]}>
        <cylinderGeometry args={[0.18, 0.28, position[1], 8]} />
        <meshStandardMaterial color="#1b211d" roughness={0.7} metalness={0.4} />
      </mesh>
      <Floodlight position={position} target={target} opacity={0.12} />
      <spotLight
        ref={light}
        position={position}
        angle={0.55}
        penumbra={0.65}
        intensity={420}
        distance={70}
        decay={1.6}
        color="#fff4dc"
        castShadow={shadow}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
    </group>
  );
}

/**
 * Estadio alrededor de la cancha. `back` = z de la tribuna del fondo (la que se ve detrás de la acción);
 * `side` = x de las tribunas laterales.
 */
export default function Stadium({ back, side = 22, cheer, towers }: { back: number; side?: number; cheer: CheerRef; towers: { position: [number, number, number]; target: [number, number, number]; shadow?: boolean }[] }) {
  const specs = useMemo<StandSpec[]>(
    () => [
      { origin: new THREE.Vector3(0, 0, back), along: new THREE.Vector3(1, 0, 0), facing: 0, length: side * 2 + 6, rows: 14 },
      { origin: new THREE.Vector3(-side, 0, back + 16), along: new THREE.Vector3(0, 0, 1), facing: Math.PI / 2, length: 30, rows: 12 },
      { origin: new THREE.Vector3(side, 0, back + 16), along: new THREE.Vector3(0, 0, 1), facing: -Math.PI / 2, length: 30, rows: 12 },
    ],
    [back, side],
  );
  return (
    <group>
      {/* pasto alrededor de la cancha hasta las tribunas */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, back + 10]} receiveShadow>
        <planeGeometry args={[side * 2 + 20, 80]} />
        <meshStandardMaterial color="#0d2a17" roughness={1} />
      </mesh>
      <Stands specs={specs} cheer={cheer} />
      <PhoneFlashes area={{ x: side, z: back, depth: 7, height: 5.5 }} />
      <LedBoards z={back + 5} width={side * 2} side={side - 2.2} />
      {towers.map((t, i) => (
        <Tower key={i} {...t} />
      ))}
    </group>
  );
}
