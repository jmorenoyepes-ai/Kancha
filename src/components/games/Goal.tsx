"use client";
import { useMemo } from "react";
import * as THREE from "three";

export const GOAL_W = 7.32;
export const GOAL_H = 2.44;
const POST = 0.06;

/** Arco reglamentario con red */
export default function Goal({ depth = 1.8 }: { depth?: number }) {
  const net = useMemo(() => {
    const pts: number[] = [];
    const hw = GOAL_W / 2;
    const step = 0.22;
    const push = (a: THREE.Vector3, b: THREE.Vector3) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    // fondo
    for (let x = -hw; x <= hw + 1e-3; x += step) push(new THREE.Vector3(x, 0, -depth), new THREE.Vector3(x, GOAL_H * 0.85, -depth));
    for (let y = 0; y <= GOAL_H * 0.85 + 1e-3; y += step) push(new THREE.Vector3(-hw, y, -depth), new THREE.Vector3(hw, y, -depth));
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
    return g;
  }, [depth]);

  const mat = <meshStandardMaterial color="#f4f1ea" roughness={0.4} metalness={0.1} />;
  return (
    <group>
      <mesh position={[-GOAL_W / 2, GOAL_H / 2, 0]} castShadow>
        <cylinderGeometry args={[POST, POST, GOAL_H, 16]} />
        {mat}
      </mesh>
      <mesh position={[GOAL_W / 2, GOAL_H / 2, 0]} castShadow>
        <cylinderGeometry args={[POST, POST, GOAL_H, 16]} />
        {mat}
      </mesh>
      <mesh position={[0, GOAL_H, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[POST, POST, GOAL_W + POST * 2, 16]} />
        {mat}
      </mesh>
      <lineSegments geometry={net}>
        <lineBasicMaterial color="#e9e2d0" transparent opacity={0.35} />
      </lineSegments>
    </group>
  );
}
