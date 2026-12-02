"use client";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StudioEnv, useFontsReady, useInView } from "../three/shared";
import { buildModelAsync, normalize } from "@/three/models";
import type { JerseyConfig } from "@/three/types";
import { IconArrow } from "../icons";

const KITS: { year: string; name: string; line: string; slug: string; cfg: JerseyConfig; back?: boolean }[] = [
  { year: "1974", name: "Edición Cafetera", line: "Algodón piqué y cuello polo con botón.", slug: "clasico-70-cafetera", cfg: { base: "#5a3a22", secondary: "#f2e8d5", accent: "#f2e8d5", pattern: "hoops", collar: "polo", retro: true } },
  { year: "1986", name: "Caribe", line: "Rayas anchas y el brillo satinado de los ochenta.", slug: "clasico-70-caribe-86", cfg: { base: "#b3262e", secondary: "#f6f1e6", accent: "#f6f1e6", pattern: "stripes", collar: "v", retro: true } },
  { year: "1992", name: "Andina", line: "Estampado geométrico y corte amplio.", slug: "clasico-70-andina-92", cfg: { base: "#1c3a6e", secondary: "#e3b04b", accent: "#e3b04b", pattern: "chevron", collar: "polo", retro: true } },
  { year: "2026", name: "KANCHA FC Local", line: "Tejido reciclado con microperforaciones.", slug: "kancha-fc-local-26", cfg: { base: "#1d6b3c", secondary: "#f2e8d5", accent: "#e3b04b", pattern: "pinstripe", collar: "v" } },
  { year: "Tú", name: "La tuya", line: "Tus colores, tu nombre, tu número.", slug: "", cfg: { base: "#111614", secondary: "#e3b04b", accent: "#e3b04b", pattern: "stripes", collar: "v", name: "TU NOMBRE", number: "10" }, back: true },
];

function Jerseys({ index }: { index: React.MutableRefObject<number> }) {
  const ready = useFontsReady();
  // camisetas reales (kit.glb) pintadas con cada diseño; si el modelo no carga, las procedurales
  const [models, setModels] = useState<THREE.Group[]>([]);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    Promise.all(KITS.map((k) => buildModelAsync({ model: "jersey", config: k.cfg }))).then((gs) => alive && setModels(gs.map((g) => normalize(g, 2.6))));
    return () => {
      alive = false;
    };
  }, [ready]);
  const root = useRef<THREE.Group>(null);
  const st = useRef({ shown: 0, flip: -1 });
  const { viewport } = useThree();
  const fit = Math.min(1, (viewport.width * 0.82) / 2.6);

  useFrame((state, dt) => {
    if (!root.current || !models.length) return;
    const s = st.current;
    if (s.flip < 0 && index.current !== s.shown) s.flip = 0;
    let extra = 0;
    if (s.flip >= 0) {
      s.flip = Math.min(1, s.flip + dt / 0.75);
      const e = 1 - Math.pow(1 - s.flip, 3);
      extra = e * Math.PI * 2;
      if (s.flip > 0.22 && s.shown !== index.current) s.shown = index.current;
      if (s.flip >= 1) s.flip = -1;
    }
    models.forEach((m, i) => (m.visible = i === s.shown));
    const t = state.clock.elapsedTime;
    const showBack = KITS[s.shown].back ? Math.PI : 0;
    root.current.rotation.y = showBack + Math.sin(t * 0.5) * 0.35 + extra;
    root.current.position.y = Math.sin(t * 0.9) * 0.06;
  });

  return (
    <group ref={root} scale={fit} position-y={fit < 1 ? 0.05 : 0}>
      {models.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  );
}

export default function KitsTimeline() {
  const wrap = useRef<HTMLElement>(null);
  const index = useRef(0);
  const [i, setI] = useState(0);
  const [stageRef, inView] = useInView<HTMLDivElement>("100px");

  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: wrap.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => {
        const n = Math.min(KITS.length - 1, Math.floor(s.progress * KITS.length * 0.999));
        if (n !== index.current) {
          index.current = n;
          setI(n);
        }
      },
    });
    return () => st.kill();
  }, []);

  const kit = KITS[i];
  return (
    <section ref={wrap} className="relative h-[420svh] bg-night" aria-labelledby="kits-title">
      <div ref={stageRef} className="sticky top-0 h-svh overflow-hidden">
        {/* año gigante al fondo */}
        <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span key={kit.year} className="display animate-[yearIn_700ms_var(--ease-out-quint)_both] text-[38vw] leading-none text-night-3 md:text-[30vw]">
            {kit.year}
          </span>
        </div>
        <Canvas
          className="!absolute inset-0"
          dpr={[1, 1.75]}
          frameloop={inView ? "always" : "never"}
          camera={{ position: [0, 0, 6.5], fov: 32 }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        >
          <StudioEnv intensity={0.6} />
          <directionalLight position={[2, 4, 5]} intensity={2.2} color="#fff1d6" />
          <directionalLight position={[-4, 1, -4]} intensity={1.6} color="#a8d8ff" />
          <Jerseys index={index} />
        </Canvas>
        <div className="wrap relative z-10 flex h-full flex-col justify-between py-[calc(var(--nav-h)+4svh)] md:flex-row md:items-end md:pb-[10svh]">
          <div className="max-w-sm">
            <p className="eyebrow">Línea Clásico 70</p>
            <h2 id="kits-title" className="display mt-3 text-[clamp(2.2rem,5vw,4.4rem)]">
              Cincuenta años de camisetas
            </h2>
          </div>
          <div className="max-w-xs md:text-right" aria-live="polite">
            <p className="display text-4xl">{kit.name}</p>
            <p className="mt-2 text-chalk-2">{kit.line}</p>
            <Link href={kit.slug ? `/producto/${kit.slug}` : "/personaliza"} className="btn btn-primary mt-5">
              {kit.slug ? "Ver la camiseta" : "Diseñar la mía"} <IconArrow size={18} />
            </Link>
            <ol className="mt-6 flex gap-1.5 md:justify-end" aria-label="Épocas">
              {KITS.map((k, n) => (
                <li key={k.year} className="h-1 w-8 rounded-full transition-colors duration-300" style={{ background: n === i ? "#8fd64a" : "#22362a" }}>
                  <span className="sr-only">{k.year}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
