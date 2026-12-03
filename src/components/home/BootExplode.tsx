"use client";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { StudioEnv, useFontsReady, useInView } from "../three/shared";
import { buildModelAsync, type ExplodePart } from "@/three/models";
import { formatCOP } from "@/lib/format";
import { IconArrow } from "../icons";
import ScrollHint from "../ScrollHint";

const CFG = { kind: "boot" as const, upper: "#1f8a4c", sole: "#f2e8d5", accent: "#e3b04b", laces: "#f2e8d5", stripe: "triple" as const };

type LabelRefs = React.MutableRefObject<(HTMLDivElement | null)[]>;

function Boot({
  progress,
  mobile,
  labels,
  onParts,
}: {
  progress: React.MutableRefObject<number>;
  mobile: boolean;
  labels: LabelRefs;
  onParts: (p: { label: string; detail: string }[]) => void;
}) {
  const ready = useFontsReady();
  const { camera, size } = useThree();
  // guayo real (.glb) por piezas; si no carga, el procedural
  const [built, setBuilt] = useState<{ obj: THREE.Group | null; parts: ExplodePart[]; base: THREE.Vector3[] }>({ obj: null, parts: [], base: [] });
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    buildModelAsync({ model: "boot", config: CFG }).then((g) => {
      if (!alive) return;
      const parts = (g.userData.parts as ExplodePart[]) ?? [];
      setBuilt({ obj: g, parts, base: parts.map((p) => p.object.position.clone()) });
    });
    return () => {
      alive = false;
    };
  }, [ready]);
  const { obj, parts, base } = built;
  useEffect(() => {
    if (parts.length) onParts(parts.map((p) => ({ label: p.label, detail: p.detail })));
  }, [parts, onParts]);
  const root = useRef<THREE.Group>(null);
  const amount = useRef(0);
  const v = useMemo(() => new THREE.Vector3(), []);
  const box = useMemo(() => new THREE.Box3(), []);

  useFrame((state, dt) => {
    const p = progress.current;
    // se desarma entre 12% y 45%, se mantiene y vuelve a armarse al final
    const target = THREE.MathUtils.smoothstep(p, 0.12, 0.45) * (1 - THREE.MathUtils.smoothstep(p, 0.82, 0.97));
    amount.current = THREE.MathUtils.damp(amount.current, target, 7, dt);
    const e = amount.current;
    parts.forEach((part, i) => part.object.position.copy(base[i]).addScaledVector(part.offset, e));
    if (root.current) {
      const t = state.clock.elapsedTime;
      root.current.rotation.y = THREE.MathUtils.lerp(-0.45, 0.55, p) + Math.sin(t * 0.4) * 0.05;
      root.current.rotation.x = 0.15 + e * 0.12;
      root.current.position.y = (mobile ? 0.85 : 0) + Math.sin(t * 0.8) * 0.04 - e * 0.12;
    }
    // leyenda: cada etiqueta sigue la altura en pantalla de su pieza; la línea llega hasta el borde derecho de la pieza
    const op = THREE.MathUtils.smoothstep(e, 0.6, 0.95);
    // 1) posición en pantalla de cada pieza
    const spots = parts.map((part, i) => {
      box.setFromObject(part.object);
      box.getCenter(v);
      v.x = box.max.x;
      v.project(camera);
      return { i, x: (v.x * 0.5 + 0.5) * size.width, y: (-v.y * 0.5 + 0.5) * size.height };
    });
    // 2) carriles: ordenadas de arriba a abajo, cada etiqueta queda al menos GAP px debajo de la anterior
    const GAP = mobile ? 30 : 52;
    const lanes = [...spots].sort((a, b) => a.y - b.y);
    for (let k = 1; k < lanes.length; k++) lanes[k].y = Math.max(lanes[k].y, lanes[k - 1].y + GAP);
    // si el bloque se sale por abajo, se sube entero
    const overflow = lanes.length ? lanes[lanes.length - 1].y - (mobile ? size.height * 0.52 : size.height - 40) : 0;
    if (overflow > 0) lanes.forEach((l) => (l.y -= overflow));
    for (const s of spots) {
      const el = labels.current[s.i];
      if (!el) continue;
      el.style.opacity = String(op);
      el.style.transform = `translate3d(0, ${s.y.toFixed(1)}px, 0)`;
      const line = el.firstElementChild as HTMLElement | null;
      if (line) {
        const left = el.getBoundingClientRect().left;
        line.style.width = `${Math.max(12, left - s.x - 8).toFixed(0)}px`;
      }
    }
  });

  if (!obj) return null;
  return (
    <group ref={root} scale={mobile ? 0.37 : 1.05} position={[mobile ? -0.3 : 0.35, mobile ? 0.85 : 0, 0]}>
      <primitive object={obj} />
    </group>
  );
}

export default function BootExplode({ productSlug = "origen-elite-fg-verde", price = 649900 }: { productSlug?: string; price?: number }) {
  const wrap = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const [legend, setLegend] = useState<{ label: string; detail: string }[]>([]);
  const [stageRef, inView] = useInView<HTMLDivElement>("100px");
  const [mobile, setMobile] = useState(false);
  const [step, setStep] = useState(0);
  // en celular la sección se queda fija mucho rato: una pista avisa que hay que seguir bajando
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    setMobile(mq.matches);
    const st = ScrollTrigger.create({
      trigger: wrap.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => {
        progress.current = s.progress;
        setStep(s.progress < 0.3 ? 0 : s.progress < 0.8 ? 1 : 2);
        setAtEnd(s.progress > 0.9);
      },
    });
    return () => st.kill();
  }, []);

  const copy = [
    { k: "Origen Élite FG", t: "Un guayo para césped natural", b: "Capellada tejida de una sola pieza, costuras reforzadas y 13 tacos cónicos. Pesa 198 gramos en talla 41." },
    { k: "Por dentro", t: "Seis piezas, cero costuras de más", b: "Cada pieza hace un trabajo: la suela agarra, la talonera sujeta el talón y el forro abraza el tobillo." },
    { k: "En tres colores", t: "Verde cancha, negro neón y crema", b: "Tallas de la 36 a la 44. Si no te queda, la cambias en 30 días." },
  ][step];

  return (
    <section ref={wrap} className="relative h-[320svh]" aria-labelledby="boot-title">
      <div ref={stageRef} className="sticky top-0 h-svh overflow-hidden bg-[radial-gradient(70%_60%_at_60%_50%,#13301f_0%,#07100b_70%)]">
        <Canvas
          className="!absolute inset-0"
          dpr={[1, 1.75]}
          frameloop={inView ? "always" : "never"}
          camera={{ position: [0, 0.3, 6.6], fov: 36 }}
          gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
        >
          <StudioEnv intensity={0.6} />
          <directionalLight position={[3, 5, 4]} intensity={2.4} color="#fff1d6" />
          <directionalLight position={[-4, 2, -3]} intensity={1.5} color="#a8d8ff" />
          <Boot progress={progress} mobile={mobile} labels={labels} onParts={setLegend} />
        </Canvas>

        {/* leyenda de piezas (columna derecha) */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-[max(12px,calc((100vw-var(--wrap))/2))] top-0 w-[96px] md:w-[210px]">
          {legend.map((l, i) => (
            <div
              key={l.label}
              ref={(el) => {
                labels.current[i] = el;
              }}
              className="absolute left-0 top-0 flex -translate-y-1/2 items-center opacity-0"
              style={{ marginTop: 0 }}
            >
              <span className="absolute right-full mr-2 h-px bg-gold/60" />
              <span>
                <span className="display block text-sm leading-tight text-chalk md:text-xl">{l.label}</span>
                <span className="hidden text-xs text-chalk-2 md:block">{l.detail}</span>
              </span>
            </div>
          ))}
        </div>

        <div className="wrap relative z-10 flex h-full flex-col justify-end pb-[8svh] md:justify-center md:pb-0">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-gradient-to-t from-night via-night/85 to-transparent md:hidden" />
          <div className="max-w-[380px]">
            <p className="eyebrow">{copy.k}</p>
            <h2 id="boot-title" className="display mt-3 text-[clamp(2.3rem,5.2vw,4.6rem)]">
              {copy.t}
            </h2>
            <p className="mt-4 text-lg text-chalk-2">{copy.b}</p>
            <div className="mt-7 flex items-center gap-5">
              <Link href={`/producto/${productSlug}`} className="btn btn-primary">
                Ver el guayo <IconArrow size={18} />
              </Link>
              <span className="display text-3xl tabular-nums">{formatCOP(price)}</span>
            </div>
            <div className="mt-8 flex gap-1.5" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-1 w-10 rounded-full transition-colors duration-300" style={{ background: i <= step ? "#8fd64a" : "#22362a" }} />
              ))}
            </div>
          </div>
        </div>
        <ScrollHint label="Sigue bajando" hidden={atEnd} className="absolute inset-x-0 bottom-[2.5svh] z-20 flex md:hidden" />
      </div>
    </section>
  );
}
