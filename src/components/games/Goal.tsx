"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export const GOAL_W = 7.32;
export const GOAL_H = 2.44;
const POST = 0.06;

/** Golpe del balón en la red (coordenadas locales del arco); la red se infla y vuelve con un rebote */
export type NetImpact = { x: number; y: number; time: number; strength?: number };

/** Arco reglamentario con red que reacciona al gol */
export default function Goal({ depth = 1.8, impact, netOpacity = 0.5 }: { depth?: number; impact?: React.MutableRefObject<NetImpact | null>; netOpacity?: number }) {
  const { net, base } = useMemo(() => {
    const pts: number[] = [];
    const hw = GOAL_W / 2;
    const step = 0.2;
    const push = (a: THREE.Vector3, b: THREE.Vector3) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    // fondo (subdividido para que pueda curvarse)
    const seg = 6;
    for (let x = -hw; x <= hw + 1e-3; x += step)
      for (let k = 0; k < seg; k++) push(new THREE.Vector3(x, (GOAL_H * 0.85 * k) / seg, -depth), new THREE.Vector3(x, (GOAL_H * 0.85 * (k + 1)) / seg, -depth));
    for (let y = 0; y <= GOAL_H * 0.85 + 1e-3; y += step)
      for (let k = 0; k < seg * 4; k++) push(new THREE.Vector3(-hw + (GOAL_W * k) / (seg * 4), y, -depth), new THREE.Vector3(-hw + (GOAL_W * (k + 1)) / (seg * 4), y, -depth));
    // techo inclinado
    for (let x = -hw; x <= hw + 1e-3; x += step) push(new THREE.Vector3(x, GOAL_H, 0), new THREE.Vector3(x, GOAL_H * 0.85, -depth));
    for (let t = 0; t <= 1.001; t += step / depth) push(new THREE.Vector3(-hw, GOAL_H - t * GOAL_H * 0.15, -t * depth), new THREE.Vector3(hw, GOAL_H - t * GOAL_H * 0.15, -t * depth));
    // laterales
    for (const sx of [-1, 1]) {
      for (let t = 0; t <= 1.001; t += step / depth) push(new THREE.Vector3(sx * hw, 0, -t * depth), new THREE.Vector3(sx * hw, GOAL_H - t * GOAL_H * 0.15, -t * depth));
      for (let y = 0; y <= GOAL_H + 1e-3; y += step) push(new THREE.Vector3(sx * hw, y, 0), new THREE.Vector3(sx * hw, Math.min(y, GOAL_H * 0.85), -depth));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return { net: g, base: Float32Array.from(pts) };
  }, [depth]);

  // la red lleva su propio tiempo desde el golpe: el reloj de R3F vuelve a 0 cuando la escena se pausa y se
  // reanuda (cambio de turno en la tanda), y con él la "edad" del golpe quedaba negativa y la red explotaba
  const last = useRef<NetImpact | null>(null);
  const age = useRef(0);
  useFrame((_, dt) => {
    const hit = impact?.current;
    const pos = net.getAttribute("position") as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    if (!hit) {
      if (arr[2] !== base[2] || net.userData.dirty) {
        arr.set(base);
        pos.needsUpdate = true;
        net.userData.dirty = false;
      }
      return;
    }
    if (hit !== last.current) {
      last.current = hit;
      age.current = 0;
    }
    age.current += Math.min(dt, 1 / 30);
    const a = age.current;
    if (a > 1.6) {
      impact!.current = null;
      return;
    }
    // inflado rápido y rebote amortiguado (siempre acotado: |amp| ≤ 0,75 × fuerza)
    const amp = (hit.strength ?? 1) * 0.75 * Math.exp(-a * 3.2) * Math.cos(a * 11) * Math.min(1, a * 14);
    for (let i = 0; i < arr.length; i += 3) {
      const bx = base[i], by = base[i + 1], bz = base[i + 2];
      const d2 = (bx - hit.x) ** 2 + (by - hit.y) ** 2;
      const back = -bz / depth; // 0 en la línea, 1 al fondo: solo se mueve la parte de atrás
      const f = Math.exp(-d2 / 0.9) * back;
      arr[i] = bx;
      arr[i + 1] = by;
      arr[i + 2] = bz - amp * f;
    }
    pos.needsUpdate = true;
    net.userData.dirty = true;
  });

  const mat = <meshStandardMaterial color="#f7f4ec" roughness={0.32} metalness={0.15} />;
  const hw = GOAL_W / 2;
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * hw, GOAL_H / 2, 0]} castShadow>
          <cylinderGeometry args={[POST, POST, GOAL_H, 20]} />
          {mat}
        </mesh>
      ))}
      <mesh position={[0, GOAL_H, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[POST, POST, GOAL_W + POST * 2, 20]} />
        {mat}
      </mesh>
      {/* soportes traseros */}
      {[-1, 1].map((s) => (
        <group key={`b${s}`}>
          <mesh position={[s * hw, (GOAL_H * 0.85) / 2, -depth]}>
            <cylinderGeometry args={[0.022, 0.022, GOAL_H * 0.85, 8]} />
            <meshStandardMaterial color="#c9c4b8" roughness={0.5} metalness={0.4} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.012, -depth]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.02, 0.02, GOAL_W, 8]} />
        <meshStandardMaterial color="#c9c4b8" roughness={0.5} metalness={0.4} />
      </mesh>
      <lineSegments geometry={net} frustumCulled={false}>
        <lineBasicMaterial color="#efe9da" transparent opacity={netOpacity} />
      </lineSegments>
    </group>
  );
}
