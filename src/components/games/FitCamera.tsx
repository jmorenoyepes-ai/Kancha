"use client";
import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Ajusta la cámara para que siempre quepa el ancho que importa (la portería) en cualquier pantalla.
 * En horizontal no cambia nada; en un celular vertical la cámara se aleja (y sube un poco) hasta que
 * entran los dos palos, en vez de cortar las esquinas. La posición final queda en camera.userData.base
 * para que otros efectos (temblor) partan de ahí.
 */
export default function FitCamera({
  halfWidth,
  planeZ,
  lookAt,
  rise = 0.08,
}: {
  halfWidth: number; // mitad del ancho que debe verse completo, en metros
  planeZ: number; // z del plano donde se mide ese ancho
  lookAt: [number, number, number];
  rise?: number; // cuánto sube la cámara por cada metro que se aleja
}) {
  const { camera, size } = useThree();
  const start = useRef<THREE.Vector3 | null>(null);
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (!start.current) start.current = cam.position.clone();
    const s = start.current;
    const aspect = size.width / Math.max(1, size.height);
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * aspect;
    const dist0 = s.z - planeZ;
    const need = halfWidth / tanH;
    const extra = Math.max(0, need - dist0);
    cam.position.set(s.x, s.y + extra * rise, s.z + extra);
    cam.lookAt(...lookAt);
    cam.userData.base = cam.position.clone();
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, halfWidth, planeZ, lookAt, rise]);
  return null;
}
