"use client";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Dust, Floodlight, Pitch, StudioEnv, useInView, useProductModel, useReducedMotion } from "../three/shared";
import { sfx } from "@/lib/sound";
import { IconArrow, IconReturn, IconTruck } from "../icons";
import Countdown from "../Countdown";
import { formatCOP } from "@/lib/format";

gsap.registerPlugin(ScrollTrigger);

const BALL = { kind: "soccer", primary: "#efe4cf", secondary: "#151515", seam: "#a99c80" };
const PITCH_Y = -1.6;
const R = 1.05;

type Shared = { progress: number; pointer: THREE.Vector2; mobile: boolean; ball: THREE.Vector3; scale: number };
export type HeroBoot = { slug: string; name: string; colorName: string; price: number; config: Record<string, unknown> };
export type HeroDrop = { slug: string; name: string; launchAt: string };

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
const ease = THREE.MathUtils.smoothstep;

/**
 * Guayo KANCHA pisando el balón (la pose de la foto de producto). Al bajar, toma impulso y patea:
 * el contacto coincide con el momento en que el balón empieza a rodar hacia la izquierda.
 */
function Boot({ shared, reduce, config }: { shared: React.MutableRefObject<Shared>; reduce: boolean; config: Record<string, unknown> }) {
  const obj = useProductModel("boot", config, BOOT_SIZE);
  const group = useRef<THREE.Group>(null);
  // alto del guayo: la suela se apoya justo encima del balón
  const half = useMemo(() => (obj ? new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).y / 2 : 0.5), [obj]);
  const t0 = useRef(0);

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
    // impulso (0 a 0,07): el talón sube y el pie se va atrás · patada (0,07 a 0,15): barre hacia la izquierda y sale
    const wind = ease(progress, 0.0, 0.07);
    const swing = ease(progress, 0.07, 0.17);
    const breathe = Math.sin(t0.current * 1.3) * 0.015 * (1 - wind);
    g.position.set(
      rest.x + (wind * 0.4 - swing * (mobile ? 3.2 : 5.5)) * sc,
      rest.y + breathe + (wind * 0.45 + swing * 2.2) * sc,
      rest.z + swing * 1.2,
    );
    g.rotation.set(0.05, Math.PI + 0.5 - swing * 0.3, -0.2 + wind * 0.7 - swing * 1.1);
    g.visible = swing < 0.999;
  });

  if (!obj) return null;
  return (
    <group ref={group}>
      <primitive object={obj} />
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

export default function HeroStage({ boot, drop }: { boot?: HeroBoot | null; drop?: HeroDrop | null }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [stageRef, inView] = useInView<HTMLDivElement>("0px");
  const reduce = useReducedMotion();
  const shared = useRef<Shared>({ progress: 0, pointer: new THREE.Vector2(), mobile: false, ball: new THREE.Vector3(2.1, PITCH_Y + R, 0), scale: 1 });
  const heroText = useRef<HTMLDivElement>(null);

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
      onUpdate: (self) => (shared.current.progress = self.progress),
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
        {/* la marca, gigante y solo en contorno, detrás de la escena */}
        <p
          data-hero="ghost"
          aria-hidden
          className="display pointer-events-none absolute inset-x-0 top-[10svh] select-none text-center text-[34vw] leading-[0.8] tracking-[-0.02em] text-transparent md:top-[9svh] md:text-[25vw]"
          style={{ WebkitTextStroke: "1.5px rgba(242,232,213,0.16)" }}
        >
          KANCHA
        </p>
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
          <div ref={heroText} className="max-w-[640px]">
            <p data-hero="eyebrow" className="eyebrow">Temporada 26/27 · Envío gratis desde $250.000</p>
            <h1 className="display mt-5 text-[clamp(2.6rem,8.4vw,7.6rem)]">
              <span data-hero="title" className="block">Equipamiento de fútbol</span>
              <span data-hero="sub" className="serif mt-2 block text-[0.62em] leading-[1] text-chalk-2">diseñado en Medellín.</span>
            </h1>
            <p data-hero="body" className="mt-6 max-w-[34rem] text-lg text-chalk-2">
              Camisetas, guayos y balones de marca propia. Pon tu nombre en la camiseta y recíbela en cualquier ciudad de
              Colombia.
            </p>
            <div data-hero="cta" className="mt-8 flex flex-wrap gap-3">
              <Link href="/tienda" className="btn btn-primary">
                Ver la tienda <IconArrow size={18} />
              </Link>
              <Link href="/personaliza" className="btn btn-ghost">
                Diseñar mi camiseta
              </Link>
            </div>
          </div>

          {/* barra inferior: el guayo que está en escena y el próximo drop (datos reales de la tienda) */}
          {(boot || drop) && (
            <div
              data-hero="aside"
              className="absolute bottom-[5svh] right-[calc((100vw-var(--wrap))/2)] hidden items-stretch divide-x divide-line/80 overflow-hidden rounded-[22px] border border-line/80 bg-night/70 backdrop-blur-md lg:flex"
            >
              {boot && (
                <Link href={`/producto/${boot.slug}`} className="group flex items-center gap-4 px-6 py-4 transition-colors duration-200 hover:bg-night-3/60">
                  <span>
                    <span className="eyebrow block !text-mute">En la cancha</span>
                    <span className="mt-1 block font-semibold">
                      {boot.name} · {boot.colorName}
                    </span>
                    <span className="text-sm tabular-nums text-chalk-2">{formatCOP(boot.price)}</span>
                  </span>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-chalk text-night transition-transform duration-200 group-hover:translate-x-0.5">
                    <IconArrow size={18} />
                  </span>
                </Link>
              )}
              {drop && (
                <Link href="/drops" className="group flex items-center gap-5 px-6 py-4 transition-colors duration-200 hover:bg-night-3/60">
                  <span>
                    <span className="eyebrow block !text-gold">Próximo drop</span>
                    <span className="mt-1 block max-w-[11rem] font-semibold leading-snug">{drop.name}</span>
                  </span>
                  <Countdown to={drop.launchAt} compact />
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Pantalla 2: reglas de la casa (el balón rueda a la izquierda) */}
        <div className="wrap flex h-svh items-end pb-[10svh] md:items-center md:justify-end md:pb-0">
          <div data-reveal className="w-full max-w-[520px] rounded-[28px] border border-line/70 bg-night/70 p-7 backdrop-blur-md md:p-9">
            <p className="eyebrow">Reglas de la casa</p>
            <h2 className="display mt-3 text-[2.3rem] sm:text-5xl md:text-6xl">Compra como en la tienda del barrio</h2>
            <ul className="mt-7 space-y-5">
              <Rule icon={<IconTruck />} title="Envío gratis desde $250.000" body="De 2 a 5 días hábiles a cualquier ciudad. Bogotá, Medellín y Cali: 24 a 48 horas." />
              <Rule icon={<IconReturn />} title="30 días para cambiar la talla" body="Si no te queda, la recogemos en tu casa sin costo." />
              <Rule
                icon={<span className="display text-lg leading-none">10</span>}
                title="Tu nombre y número, estampados en Medellín"
                body="Personalización termosellada que aguanta la lavadora."
              />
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
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pitch text-chalk">{icon}</span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-chalk-2">{body}</span>
      </span>
    </li>
  );
}
