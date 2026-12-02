"use client";
import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { StudioEnv } from "@/components/three/shared";
import { loadPlayer, POSES, runPose, type PoseName, type PlayerRig } from "@/three/player";

const KIT = { shirt: "#e8622c", sleeves: "#111614", shorts: "#111614", socks: "#e8622c", boots: "#111614", accent: "#d7ff3a" };
const LIST: (PoseName | "run")[] = ["idle", "ready", "dive", "celebrate", "dismay", "windup", "strike", "run"];

function Posed({ pose, x, side }: { pose: PoseName | "run"; x: number; side: boolean }) {
  const [rig, setRig] = useState<PlayerRig | null>(null);
  useEffect(() => {
    loadPlayer(KIT, { gloves: { palm: "#e9e4d8", back: "#e8622c", accent: "#111614" } }).then((r) => {
      r.apply(pose === "run" ? runPose(0.9) : POSES[pose]);
      setRig(r);
    });
  }, [pose]);
  if (!rig) return null;
  return <primitive object={rig.object} position={[x, 0, 0]} rotation-y={side ? Math.PI / 2 : 0} />;
}

export default function Preview() {
  const [side, setSide] = useState(false);
  return (
    <div className="h-svh bg-night pt-16" data-ready="1">
      <button className="btn btn-ghost absolute right-4 top-20 z-10" onClick={() => setSide((s) => !s)}>
        {side ? "Frente" : "Perfil"}
      </button>
      <Canvas camera={{ position: [0, 1.1, 9], fov: 40 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping }}>
        <color attach="background" args={["#1a2a20"]} />
        <StudioEnv intensity={0.8} />
        <directionalLight position={[3, 6, 5]} intensity={2.2} />
        <directionalLight position={[-4, 3, -3]} intensity={1} color="#a8d8ff" />
        {LIST.map((p, i) => (
          <Posed key={p} pose={p} x={(i - (LIST.length - 1) / 2) * 1.05} side={side} />
        ))}
      </Canvas>
    </div>
  );
}
