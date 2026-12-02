"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/**
 * Ráfaga de partículas para los juegos: briznas de pasto y polvo al patear, chispas al atajar.
 * Un solo sistema de puntos con un grupo fijo de partículas que se reciclan (cero objetos nuevos por frame).
 * Con "reducir movimiento" activado no dispara nada.
 */
export type BurstOpts = { count?: number; colors: string[]; speed?: number; up?: number; gravity?: number; life?: number; size?: number };
export type BurstApi = { fire: (x: number, y: number, z: number, o: BurstOpts) => void };

const N = 160;

export default function Burst({ api }: { api: React.MutableRefObject<BurstApi | null> }) {
  const pts = useRef<THREE.Points>(null);
  const sim = useMemo(
    () => ({
      pos: new Float32Array(N * 3),
      col: new Float32Array(N * 3),
      vel: new Float32Array(N * 3),
      life: new Float32Array(N), // segundos restantes
      max: new Float32Array(N),
      grav: new Float32Array(N),
      next: 0,
    }),
    [],
  );
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(sim.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(sim.col, 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < N; i++) sim.pos[i * 3 + 1] = -100; // fuera de cámara hasta que se usen
    return g;
  }, [sim]);
  const mat = useMemo(() => new THREE.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true }), []);
  const tmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    api.current = {
      fire(x, y, z, o) {
        if (reduce) return;
        const count = o.count ?? 28;
        const speed = o.speed ?? 2.2;
        mat.size = o.size ?? 0.06;
        for (let k = 0; k < count; k++) {
          const i = sim.next;
          sim.next = (sim.next + 1) % N;
          const a = Math.random() * Math.PI * 2;
          const r = (0.35 + Math.random() * 0.65) * speed;
          sim.pos.set([x, y, z], i * 3);
          sim.vel.set([Math.cos(a) * r, (o.up ?? 1.6) * (0.5 + Math.random()), Math.sin(a) * r], i * 3);
          tmp.set(o.colors[k % o.colors.length]);
          sim.col.set([tmp.r, tmp.g, tmp.b], i * 3);
          sim.max[i] = sim.life[i] = (o.life ?? 0.7) * (0.6 + Math.random() * 0.6);
          sim.grav[i] = o.gravity ?? 6;
        }
      },
    };
    return () => {
      api.current = null;
    };
  }, [api, mat, sim, tmp]);

  useEffect(() => () => {
    geo.dispose();
    mat.dispose();
  }, [geo, mat]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    let alive = false;
    for (let i = 0; i < N; i++) {
      if (sim.life[i] <= 0) continue;
      alive = true;
      sim.life[i] -= dt;
      const j = i * 3;
      sim.vel[j + 1] -= sim.grav[i] * dt;
      sim.pos[j] += sim.vel[j] * dt;
      sim.pos[j + 1] = Math.max(0.01, sim.pos[j + 1] + sim.vel[j + 1] * dt);
      sim.pos[j + 2] += sim.vel[j + 2] * dt;
      // se apaga hacia el final de su vida (oscurece el color: con mezcla normal equivale a desvanecer)
      if (sim.life[i] <= 0) sim.pos[j + 1] = -100;
      else {
        const f = Math.min(1, (sim.life[i] / sim.max[i]) * 2.5);
        sim.col[j] *= f < 1 ? 0.96 : 1;
        sim.col[j + 1] *= f < 1 ? 0.96 : 1;
        sim.col[j + 2] *= f < 1 ? 0.96 : 1;
      }
    }
    if (alive || pts.current?.visible) {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      if (pts.current) pts.current.visible = alive;
    }
  });

  return <points ref={pts} geometry={geo} material={mat} frustumCulled={false} visible={false} />;
}
