"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { StudioEnv, useProductModel, useReducedMotion } from "./shared";
import { displayRotation } from "@/three/models";
import { IconRotate } from "../icons";

function Model({ model, config, flip }: { model: string; config: object; flip: number }) {
  const obj = useProductModel(model, config, model === "ball" ? 1.9 : 2.3);
  const g = useRef<THREE.Group>(null);
  const target = useRef(0);
  useEffect(() => {
    target.current = flip;
  }, [flip]);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, target.current, 5, dt);
  });
  if (!obj) return null;
  return (
    <group rotation={displayRotation(model)}>
      <group ref={g}>
        <primitive object={obj} />
      </group>
    </group>
  );
}

/** Visor 3D interactivo: arrastra para girar */
export default function ProductViewer({ model, config, flip = 0, className = "" }: { model: string; config: object; flip?: number; className?: string }) {
  const reduce = useReducedMotion();
  const [touched, setTouched] = useState(false);
  return (
    <div className={/\b(absolute|fixed)\b/.test(className) ? className : `relative ${className}`}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.3, 5.2], fov: 32 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
        onPointerDown={() => setTouched(true)}
        style={{ touchAction: "pan-y" }}
      >
        <StudioEnv intensity={0.6} />
        <directionalLight position={[3, 5, 4]} intensity={2.3} color="#fff1d6" />
        <directionalLight position={[-4, 2, -3]} intensity={1.5} color="#a8d8ff" />
        <Model model={model} config={config} flip={flip} />
        <ContactShadows position={[0, -1.25, 0]} opacity={0.55} scale={6} blur={2.6} far={2.5} color="#000" />
        <OrbitControls
          enablePan={false}
          enableZoom
          minDistance={3.4}
          maxDistance={7}
          minPolarAngle={Math.PI * 0.25}
          maxPolarAngle={Math.PI * 0.62}
          autoRotate={!reduce && !touched}
          autoRotateSpeed={1.1}
          enableDamping
        />
      </Canvas>
      <p className={`pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-night/70 px-3 py-1.5 text-xs text-chalk-2 backdrop-blur transition-opacity duration-500 ${touched ? "opacity-0" : "opacity-100"}`}>
        <IconRotate size={14} /> Arrastra para girar
      </p>
    </div>
  );
}
