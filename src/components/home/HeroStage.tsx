"use client";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Dust, Floodlight, Pitch, StudioEnv, useInView, useProductModel, useReducedMotion } from "../three/shared";
import { sfx } from "@/lib/sound";
import { IconArrow, IconReturn, IconTruck } from "../icons";
import ScrollHint from "../ScrollHint";

gsap.registerPlugin(ScrollTrigger);

const BALL = { kind: "soccer", primary: "#efe4cf", secondary: "#151515", seam: "#a99c80" };
const PITCH_Y = -1.6;
const R = 1.05;

type Shared = { progress: number; pointer: THREE.Vector2; mobile: boolean; ball: THREE.Vector3; scale: number };
export type HeroBoot = { slug: string; name: string; colorName: string; price: number; config: Record<string, unknown> };

function Ball({ shared, reduce }: { shared: React.MutableRefObject<Shared>; reduce: boolean }) {
  const obj = useProductModel("ball", BALL, R * 2);
  const group = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  // física de la caída inicial
  const phys = useRef({ y: reduce ? PITCH_Y + R : 5.5, vy: 0, landed: reduce, bounces: 0, roll: 0 });
  const tilt = useRef(new THREE.Vector2());

  const shadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(0,0,0,0.75)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const g = group.current, s = spin.current;
    if (!g || !s) return;
    const p = phys.current;
    const { progress, pointer, mobile } = shared.current;

    // en celular el balón es más pequeño para que tenga espacio de rodar arriba del texto
    const sc = mobile ? 0.62 : 0.8;
    const r = R * sc;
    g.scale.setScalar(sc);

    // caída con rebotes
    if (!p.landed) {
      p.vy -= 22 * dt;
      p.y += p.vy * dt;
      const floor = PITCH_Y + r;
      if (p.y < floor) {
        p.y = floor;
        if (Math.abs(p.vy) > 1.2 && p.bounces < 4) {
          if (p.bounces === 0) sfx.kick();
          p.vy = -p.vy * 0.48;
          p.bounces++;
        } else {
          p.vy = 0;
          p.landed = true;
        }
      }
    }

    // recorrido con el scroll: de la derecha (hero) a la izquierda (reglas de la casa);
    // en celular rueda de lado a lado por la franja de arriba, encima del texto
    const t = THREE.MathUtils.smoothstep(progress, mobile ? 0.05 : 0.15, mobile ? 0.75 : 0.85);
    const startX = mobile ? 0.2 : 1.75;
    const endX = mobile ? -0.75 : -2.3;
    const x = THREE.MathUtils.lerp(startX, endX, t);
    const z = THREE.MathUtils.lerp(0, mobile ? 0.3 : 0.6, t);
    const prevX = g.position.x;
    g.position.x = THREE.MathUtils.damp(g.position.x, x, 6, dt);
    g.position.z = THREE.MathUtils.damp(g.position.z, z, 6, dt);
    const lift = mobile ? THREE.MathUtils.lerp(2.15, 2.35, t) : 0;
    g.position.y = p.y + lift;

    // rodar de verdad: el giro corresponde a la distancia recorrida
    shared.current.ball.copy(g.position);
    shared.current.scale = sc;
    const dx = g.position.x - prevX;
    s.rotation.z -= dx / r;

    // giro en reposo + inclinación hacia el puntero (resorte suave)
    if (!reduce) {
      s.rotation.y += dt * (p.landed ? 0.35 : 2.2);
      tilt.current.x = THREE.MathUtils.damp(tilt.current.x, pointer.y * 0.35, 3, dt);
      tilt.current.y = THREE.MathUtils.damp(tilt.current.y, pointer.x * 0.5, 3, dt);
      g.rotation.x = tilt.current.x;
      g.rotation.y = tilt.current.y;
    }

    if (shadow.current) {
      const h = Math.max(0, g.position.y - (PITCH_Y + r) - lift);
      const k = 1 / (1 + h * 0.5);
      shadow.current.position.set(g.position.x, PITCH_Y + 0.01, g.position.z);
      shadow.current.scale.setScalar(2.6 * sc * (0.6 + 0.4 * k));
      (shadow.current.material as THREE.MeshBasicMaterial).opacity = (mobile ? 0.35 : 0.8) * k;
    }
  });

  if (!obj) return null;
  return (
    <>
      <group ref={group}>
        <group ref={spin}>
          <primitive object={obj} />
        </group>
      </group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

const BOOT_SIZE = 2.5;

// perfil de la pierna con media (radio, altura) desde el tobillo hasta la rodilla, en unidades del guayo
const LEG_PROFILE = [
  [0.3, -0.2], [0.34, 0], [0.37, 0.4], [0.42, 1], [0.52, 1.8], [0.56, 2.4], [0.52, 3.1], [0.47, 3.9], [0.48, 4.8],
].map(([r, y]) => new THREE.Vector2(r, y));
const BAND_PROFILE = [[0.515, 3.0], [0.51, 3.18], [0.505, 3.36]].map(([r, y]) => new THREE.Vector2(r, y));

/** Pierna del jugador: media vinotinto (contrasta con el guayo lima y no tapa los íconos del menú) con una franja lima, sale del cuello del guayo y se pierde arriba del cuadro */
function Leg({ len, half }: { len: number; half: number }) {
  const sock = useMemo(() => new THREE.LatheGeometry(LEG_PROFILE, 40), []);
  const band = useMemo(() => new THREE.LatheGeometry(BAND_PROFILE, 40), []);
  return (
    // el cuello del guayo queda cerca del talón (el talón está hacia -x en el modelo)
    <group position={[-len * 0.2, half * 0.55, 0]} rotation={[0, 0, 0.18]} scale={[1, 1, 0.86]}>
      <mesh geometry={sock} castShadow>
        <meshStandardMaterial color="#7d2533" roughness={0.88} />
      </mesh>
      <mesh geometry={band}>
        <meshStandardMaterial color="#8fd64a" roughness={0.8} />
      </mesh>
    </group>
  );
}
const ease = THREE.MathUtils.smoothstep;

/**
 * Guayo KANCHA pisando el balón (la pose de la foto de producto). Al bajar, toma impulso y patea:
 * el contacto coincide con el momento en que el balón empieza a rodar hacia la izquierda.
 */
function Boot({ shared, reduce, config }: { shared: React.MutableRefObject<Shared>; reduce: boolean; config: Record<string, unknown> }) {
  const obj = useProductModel("boot", config, BOOT_SIZE);
  const group = useRef<THREE.Group>(null);
  // alto del guayo: la suela se apoya justo encima del balón
  const size = useMemo(() => (obj ? new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()) : new THREE.Vector3(2.5, 1, 1)), [obj]);
  const half = size.y / 2;
  const t0 = useRef(0);
  const tmp = useMemo(() => ({ rest: new THREE.Euler(0.05, Math.PI + 0.5, -0.2), q: new THREE.Quaternion(), z: new THREE.Quaternion(), axis: new THREE.Vector3(0, 0, 1) }), []);

  useFrame((state, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 1 / 30);
    const { progress, ball, scale: sc, mobile } = shared.current;
    t0.current += dt;
    // la pose sigue al balón: la suela delantera sobre la parte de arriba
    // la punta (hacia la izquierda) pisa el balón y el talón queda arriba, como en una foto de producto
    const rest = new THREE.Vector3(ball.x + 0.55 * sc, ball.y + (R + half - 0.2) * sc, ball.z + 0.05);
    g.scale.setScalar(sc);
    if (reduce) {
      // sin movimiento: pisa el balón y desaparece cuando el balón empieza a rodar
      g.position.copy(rest);
      g.rotation.set(0.05, Math.PI + 0.5, -0.2);
      g.visible = progress < 0.12;
      return;
    }
    // la patada es un péndulo desde la cadera (fuera del cuadro, arriba): pierna y guayo giran juntos
    // impulso (0 a 0,07): el pie se va atrás, a la derecha · patada (0,07 a 0,17): barre hacia la izquierda y sale por arriba
    // el pie pasa por el balón (ángulo 0) justo cuando el balón empieza a rodar (~15 %), y la cadera avanza con la patada
    const wind = ease(progress, 0.0, 0.1);
    const swing = ease(progress, 0.1, 0.24);
    const breathe = Math.sin(t0.current * 1.3) * 0.015 * (1 - wind);
    const L = 4.4 * sc;
    const px = rest.x + (0.5 - swing * 2.6) * sc, py = rest.y + L + swing * 1.2 * sc;
    const theta = 0.4 * wind - 1.3 * swing;
    const c = Math.cos(theta), sn = Math.sin(theta);
    const dx = rest.x - px, dy = rest.y - py;
    g.position.set(px + dx * c - dy * sn, py + dx * sn + dy * c + breathe, rest.z + swing * 0.6);
    // giro en el plano de la pantalla (eje z del mundo) sobre la pose de reposo
    g.quaternion.setFromEuler(tmp.rest).premultiply(tmp.z.setFromAxisAngle(tmp.axis, theta));
    g.visible = swing < 0.999;
  });

  if (!obj) return null;
  return (
    <group ref={group}>
      <primitive object={obj} />
      <Leg len={size.x} half={half} />
    </group>
  );
}

function CameraRig({ shared }: { shared: React.MutableRefObject<Shared> }) {
  const { camera } = useThree();
  useFrame((_, dt) => {
    const { progress, pointer, mobile } = shared.current;
    const t = THREE.MathUtils.smoothstep(progress, 0.1, 0.9);
    const tx = pointer.x * 0.25;
    const ty = THREE.MathUtils.lerp(0.7, 0.15, t) + pointer.y * 0.12;
    const tz = THREE.MathUtils.lerp(mobile ? 11 : 7.2, mobile ? 10.5 : 6.2, t);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, tx, 3, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, ty, 3, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, tz, 3, dt);
    camera.lookAt(0, THREE.MathUtils.lerp(-0.2, -0.6, t), 0);
  });
  return null;
}

export default function HeroStage({ boot }: { boot?: HeroBoot | null }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [stageRef, inView] = useInView<HTMLDivElement>("0px");
  const reduce = useReducedMotion();
  const shared = useRef<Shared>({ progress: 0, pointer: new THREE.Vector2(), mobile: false, ball: new THREE.Vector3(2.1, PITCH_Y + R, 0), scale: 1 });
  const heroText = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  // en celular el texto sube por encima del balón: se desvanece mientras sale, así el balón rueda limpio
  useEffect(() => {
    if (reduce || !heroText.current) return;
    const mm = gsap.matchMedia();
    mm.add("(max-width: 767px)", () => {
      gsap.to(heroText.current, {
        opacity: 0,
        y: -30,
        ease: "none",
        scrollTrigger: { trigger: wrap.current, start: "top top", end: "+=25%", scrub: true },
      });
    });
    return () => mm.revert();
  }, [reduce]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const set = () => (shared.current.mobile = mq.matches);
    set();
    mq.addEventListener("change", set);
    const st = ScrollTrigger.create({
      trigger: wrap.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        shared.current.progress = self.progress;
        setScrolled(self.progress > 0.03);
      },
    });
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      shared.current.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      st.kill();
      mq.removeEventListener("change", set);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <section ref={wrap} className="relative h-[200svh]" aria-label="Presentación">
      <div ref={stageRef} className="sticky top-0 h-svh overflow-hidden bg-night">
        <Canvas
          className="!absolute inset-0"
          dpr={[1, 1.75]}
          shadows="percentage"
          frameloop={inView ? "always" : "never"}
          camera={{ position: [0, 0.7, 7.2], fov: 34 }}
          gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
        >
          <fog attach="fog" args={["#07100b", 9, 24]} />
          <StudioEnv intensity={0.35} />
          <ambientLight intensity={0.15} />
          <directionalLight position={[4, 8, 3]} intensity={2.6} color="#fff1d6" castShadow shadow-mapSize={[1024, 1024]} />
          <directionalLight position={[-5, 3, -4]} intensity={1.4} color="#a8d8ff" />
          <Floodlight position={[-9, 7, -11]} />
          <Floodlight position={[9.5, 7.5, -10]} />
          <Floodlight position={[0.5, 8.5, -17]} opacity={0.1} />
          <Pitch y={PITCH_Y} />
          <Dust />
          <Ball shared={shared} reduce={reduce} />
          {boot && <Boot shared={shared} reduce={reduce} config={boot.config} />}
          <CameraRig shared={shared} />
        </Canvas>
        {/* viñeta para legibilidad del texto */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 80% at 70% 40%, transparent 30%, rgba(7,16,11,0.55) 70%, #07100b 100%), linear-gradient(90deg, rgba(7,16,11,0.85) 0%, rgba(7,16,11,0.2) 55%, transparent 70%)",
          }}
        />
      </div>

      {/* en móvil el texto va abajo: degradado para leerlo sobre el césped */}
      <div aria-hidden className="pointer-events-none sticky top-0 -mt-[100svh] h-svh bg-gradient-to-t from-night via-night/70 via-45% to-transparent to-70% md:hidden" />
      <div className="relative z-10 -mt-[100svh]">
        {/* Pantalla 1: hero */}
        <div className="wrap relative flex h-svh flex-col justify-end pb-[12svh] md:justify-center md:pb-0">
          <div ref={heroText} className="max-w-[440px]">
            <p data-hero="eyebrow" className="eyebrow">Diseñado en Medellín</p>
            <h1 className="display mt-4 text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.92]">
              <span data-hero="title" className="block">Equipamiento de fútbol</span>
            </h1>
            <p data-hero="body" className="mt-4 max-w-[24rem] text-chalk-2">Camisetas, guayos y balones de marca propia. Envío a toda Colombia.</p>
            <div data-hero="cta" className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/tienda" className="btn btn-primary">
                Ver la tienda <IconArrow size={18} />
              </Link>
              <Link href="/personaliza" className="text-sm font-semibold text-chalk-2 underline decoration-chalk/30 underline-offset-4 transition-colors duration-200 hover:text-chalk hover:decoration-chalk">
                Diseñar mi camiseta
              </Link>
            </div>
          </div>
          <ScrollHint hidden={scrolled} className="absolute inset-x-0 bottom-[3svh] hidden md:flex" />
        </div>

        {/* Pantalla 2: reglas de la casa (el balón rueda a la izquierda) */}
        <div className="wrap flex h-svh items-end pb-[10svh] md:items-center md:justify-end md:pb-0">
          <div data-reveal className="w-full max-w-[400px] rounded-[24px] border border-line/70 bg-night/70 p-6 backdrop-blur-md">
            <h2 className="eyebrow">Compra sin riesgo</h2>
            <ul className="mt-5 space-y-4">
              <Rule icon={<IconTruck />} title="Envío gratis desde $250.000" body="De 2 a 5 días hábiles." />
              <Rule icon={<IconReturn />} title="30 días para cambiar la talla" body="La recogemos en tu casa." />
              <Rule icon={<span className="display text-lg leading-none">10</span>} title="Tu nombre y número" body="Estampados en Medellín." />
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Rule({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <li className="flex gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pitch text-chalk">{icon}</span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-chalk-2">{body}</span>
      </span>
    </li>
  );
}
