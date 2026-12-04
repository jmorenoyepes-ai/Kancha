"use client";
import Link from "next/link";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Dust, Floodlight, Pitch, StudioEnv, useFontsReady, useInView, useProductModel, useReducedMotion } from "../three/shared";
import { buildBall, normalize } from "@/three/models";
import type { BallConfig } from "@/three/types";
import { sfx } from "@/lib/sound";
import { IconArrow, IconReturn, IconTruck } from "../icons";
import ScrollHint from "../ScrollHint";

gsap.registerPlugin(ScrollTrigger);

// en el hero va el balón hecho con three.js (32 paneles con costuras en relieve y laca), no el .glb del catálogo
const BALL: BallConfig = { kind: "soccer", primary: "#efe4cf", secondary: "#151515", seam: "#a99c80" };
// eje de giro del balón en reposo: inclinado, así los paneles pasan en diagonal y se nota que gira
const SPIN_AXIS = new THREE.Vector3(0.85, 0.35, 0.4).normalize();
const PITCH_Y = -1.6;
const R = 1.05;

type Shared = { progress: number; pointer: THREE.Vector2; mobile: boolean; ball: THREE.Vector3; scale: number; smooth: number };
export type HeroBoot = { slug: string; name: string; colorName: string; price: number; config: Record<string, unknown> };

function Ball({ shared, reduce }: { shared: React.MutableRefObject<Shared>; reduce: boolean }) {
  const fonts = useFontsReady();
  const obj = useMemo(() => (fonts ? normalize(buildBall(BALL), R * 2) : null), [fonts]);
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

  useEffect(() => {
    obj?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
  }, [obj]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const g = group.current, s = spin.current;
    if (!g || !s) return;
    const p = phys.current;
    // el progreso del scroll llega con inercia: la patada no salta con cada tirón de la rueda
    shared.current.smooth = reduce ? shared.current.progress : THREE.MathUtils.damp(shared.current.smooth, shared.current.progress, 3.2, dt);
    const { smooth: progress, pointer, mobile } = shared.current;

    // en celular el balón es más pequeño para que tenga espacio de rodar arriba del texto
    const sc = mobile ? 0.7 : 0.9;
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

    // recorrido con el scroll: del centro (hero, la escena es la protagonista) a la izquierda (reglas de la casa);
    // en celular rueda de lado a lado por la franja de arriba, encima del texto
    // sale disparado justo cuando el pie lo golpea (ver Boot) y frena rodando: así el pie no lo atraviesa en el remate
    const u = THREE.MathUtils.clamp((progress - 0.19) / (mobile ? 0.38 : 0.42), 0, 1);
    const t = 1 - Math.pow(1 - u, 3);
    const startX = mobile ? 0.2 : -0.2;
    const endX = mobile ? -0.75 : -2.3;
    const x = THREE.MathUtils.lerp(startX, endX, t);
    const z = THREE.MathUtils.lerp(0, mobile ? 0.3 : 0.6, t);
    const prevX = g.position.x;
    g.position.x = THREE.MathUtils.damp(g.position.x, x, 10, dt);
    g.position.z = THREE.MathUtils.damp(g.position.z, z, 10, dt);
    const lift = mobile ? THREE.MathUtils.lerp(1.35, 1.6, t) : 0;
    g.position.y = p.y + lift;

    // rodar de verdad: el giro corresponde a la distancia recorrida
    shared.current.ball.copy(g.position);
    shared.current.scale = sc;
    const dx = g.position.x - prevX;
    s.rotateOnWorldAxis(Z_AXIS, -dx / r);

    // giro en reposo + inclinación hacia el puntero (resorte suave)
    if (!reduce) {
      // gira y rueda siempre: rápido mientras cae y en el aire, sostenido en el piso
      s.rotateOnWorldAxis(SPIN_AXIS, dt * (p.landed ? 1.25 : 2.4));
      tilt.current.x = THREE.MathUtils.damp(tilt.current.x, pointer.y * 0.12, 3, dt);
      tilt.current.y = THREE.MathUtils.damp(tilt.current.y, pointer.x * 0.18, 3, dt);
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

// perfiles torneados (radio, altura) en unidades del guayo. Canilla: tobillo fino, pantorrilla, media hasta
// debajo de la rodilla y la rodilla en piel. El muslo va aparte porque gira desde la cadera.
const SOCK_PROFILE = [
  [0.29, -0.2], [0.32, 0], [0.35, 0.45], [0.42, 1.05], [0.52, 1.75], [0.56, 2.25], [0.53, 2.8], [0.48, 3.3], [0.475, 3.42],
].map(([r, y]) => new THREE.Vector2(r, y));
const BAND_PROFILE = [[0.52, 2.86], [0.51, 3.06], [0.495, 3.26]].map(([r, y]) => new THREE.Vector2(r, y));
const KNEE_PROFILE = [[0.46, 3.36], [0.47, 3.6], [0.5, 3.95], [0.52, 4.25]].map(([r, y]) => new THREE.Vector2(r, y));
const KNEE_Y = 4.0;
// muslo: de la rodilla (0) a la cadera (1), con la pantaloneta en la parte de arriba
const THIGH_PROFILE = [[0.5, -0.05], [0.56, 0.2], [0.66, 0.5], [0.72, 0.7], [0.74, 1.3]].map(([r, y]) => new THREE.Vector2(r, y));
const SHORTS_PROFILE = [[0.8, 0.62], [0.82, 0.7], [0.86, 1.3]].map(([r, y]) => new THREE.Vector2(r, y));
const SKIN = "#7a4a30";

// la pierna sale del cuello del guayo (cerca del talón, hacia -x en el modelo)
type Collar = { x: number; top: number; z: number; rx: number; rz: number };
/** la media nace dentro de la boca del guayo (medida del forro), con su mismo ancho y largo, y sube inclinada hacia el talón */
const legMatrix = (c: Collar) => {
  const sx = THREE.MathUtils.clamp(c.rx / 0.32, 0.6, 2);
  const sz = THREE.MathUtils.clamp(c.rz / 0.32, sx / 1.25, sx * 1.1);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(c.x, c.top - 0.12, c.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.16)),
    new THREE.Vector3(sx, 1, sz),
  );
};

/** tejido de la media: canalé redondeado (onda, no rayas duras) con el grano irregular del punto */
function useRibTexture() {
  return useMemo(() => {
    const W = 64, H = 64;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(W, H);
    // semilla fija: el mismo tejido en cada carga
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const rib = 0.5 + 0.5 * Math.cos((x / W) * Math.PI * 2 * 4); // 4 costillas por mosaico
        const knit = 0.5 + 0.5 * Math.sin((y / H) * Math.PI * 2 * 16 + (x % 16 < 8 ? 0 : Math.PI)); // puntadas
        const v = 175 + rib * 45 + knit * 12 + (rnd() - 0.5) * 18;
        const i = (y * W + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v));
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 7);
    t.anisotropy = 8;
    return t;
  }, []);
}

/** Canilla del jugador: media vinotinto con canalé y franja lima (contrasta con el guayo y no tapa los íconos del menú), rodilla en piel */
function Shin({ collar, ribs }: { collar: Collar; ribs: THREE.Texture }) {
  const geo = useMemo(
    () => ({ sock: new THREE.LatheGeometry(SOCK_PROFILE, 44), band: new THREE.LatheGeometry(BAND_PROFILE, 44), knee: new THREE.LatheGeometry(KNEE_PROFILE, 44) }),
    [],
  );
  const m = useMemo(() => legMatrix(collar), [collar]);
  return (
    <group matrix={m} matrixAutoUpdate={false}>
      <mesh geometry={geo.sock} castShadow>
        <meshStandardMaterial color="#8a2b3a" map={ribs} roughness={0.95} bumpMap={ribs} bumpScale={0.35} />
      </mesh>
      <mesh geometry={geo.band}>
        <meshStandardMaterial color="#9fe05a" map={ribs} roughness={0.9} bumpMap={ribs} bumpScale={0.35} />
      </mesh>
      <mesh geometry={geo.knee} castShadow>
        <meshStandardMaterial color={SKIN} roughness={0.6} />
      </mesh>
    </group>
  );
}

const ease = THREE.MathUtils.smoothstep;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

const Y = new THREE.Vector3(0, 1, 0);

/**
 * Pierna con el guayo KANCHA que patea el balón. Con la página quieta no está: solo entra cuando empieza el scroll.
 * Tiene cadera y rodilla y barre en diagonal. Entrada e impulso: baja desde arriba a la derecha con la rodilla
 * doblada (el talón sube). Golpe: la rodilla se estira de golpe y el empeine llega al balón por detrás justo cuando
 * sale. Remate: el muslo sigue de largo hacia la cámara y la pierna sale por arriba del cuadro.
 */
function Boot({ shared, reduce, config }: { shared: React.MutableRefObject<Shared>; reduce: boolean; config: Record<string, unknown> }) {
  const obj = useProductModel("boot", config, BOOT_SIZE);
  const hip = useRef<THREE.Group>(null);
  const knee = useRef<THREE.Group>(null);
  const content = useRef<THREE.Group>(null);
  const thigh = useRef<THREE.Group>(null);
  const ribs = useRibTexture();
  // alto del guayo: la suela se apoya justo encima del balón
  const size = useMemo(() => (obj ? new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()) : new THREE.Vector3(2.5, 1, 1)), [obj]);
  const half = size.y / 2;
  // boca del guayo: la caja del forro (en el espacio del guayo, antes de montarlo en la escena)
  const collar = useMemo<Collar>(() => {
    const lining = obj?.getObjectByName("lining");
    if (!obj || !lining) return { x: -size.x * 0.2, top: half * 0.55, z: 0, rx: 0.32, rz: 0.28 };
    obj.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(lining);
    const c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3());
    return { x: c.x, top: b.max.y, z: c.z, rx: d.x * 0.5 * 0.45, rz: d.z * 0.5 * 0.45 };
  }, [obj, size.x, half]);
  const geo = useMemo(() => ({ thigh: new THREE.LatheGeometry(THIGH_PROFILE, 44), shorts: new THREE.LatheGeometry(SHORTS_PROFILE, 44) }), []);
  // ejes del barrido: el impulso va atrás y al fondo; el remate sigue la salida del balón (a la izquierda)
  const axes = useMemo(() => {
    const ax = (deg: number) => new THREE.Vector3(Math.sin(deg * THREE.MathUtils.DEG2RAD), 0, Math.cos(deg * THREE.MathUtils.DEG2RAD));
    return { back: ax(62), follow: ax(14) };
  }, []);
  const tmp = useMemo(() => {
    // pose de golpe: la punta mira a la izquierda y un poco hacia la cámara, inclinada hacia abajo (golpe con el empeine)
    const qRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, Math.PI + 0.2, -0.5));
    return { qRest, rot: new THREE.Matrix4().makeRotationFromQuaternion(qRest), leg: legMatrix(collar), m: new THREE.Matrix4(), k: new THREE.Vector3(), dir: new THREE.Vector3() };
  }, [collar]);

  // acabado del guayo en el hero: proyecta sombra sobre el balón (así se ve apoyado, no pegado encima) y la
  // capellada pierde el moteado del sombreado horneado, que de cerca parecía manchas
  useEffect(() => {
    obj?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      const u = mat.userData.colors;
      if (!u) return;
      u.uShade.value = 0.3;
      u.uLight.value.lerp(u.uDark.value, 0.7);
      mat.envMapIntensity = 0.8;
    });
  }, [obj]);

  useFrame(() => {
    const h = hip.current, kn = knee.current, c = content.current, th = thigh.current;
    if (!h || !kn || !c || !th) return;
    const { smooth: progress, ball, scale: sc } = shared.current;
    // pose de golpe: el guayo detrás del balón (a la derecha), el empeine a la altura del centro
    const rest = new THREE.Vector3(ball.x + 2.1 * sc, ball.y + 0.35 * sc, ball.z + 0.15 * sc);
    // rodilla (relativa al guayo en reposo) y cadera, un muslo más arriba
    const { k, m, dir } = tmp;
    m.copy(tmp.rot).scale(new THREE.Vector3(sc, sc, sc)).multiply(tmp.leg);
    k.set(0, KNEE_Y, 0).applyMatrix4(m);
    const thighLen = 4.3 * sc;
    const hipRest = new THREE.Vector3(rest.x + k.x + 0.35 * sc, rest.y + k.y + thighLen, rest.z);
    const kneeLocal = new THREE.Vector3(rest.x + k.x - hipRest.x, rest.y + k.y - hipRest.y, 0);

    // con la página quieta solo está el balón. Al bajar: la pierna entra desde arriba a la derecha ya tomando
    // impulso (0 a 0,12), la rodilla se estira de golpe hasta el balón (0,12 a 0,19, cuando arranca) y remata
    // por encima del cuadro (0,19 a 0,46). La "pose de golpe" es la de reposo del esqueleto.
    const P = progress;
    let thighA = 0, flex = 0, follow = 0, up = 1;
    if (!reduce) {
      const enter = ease(P, 0.0, 0.11);
      up = 1 - enter;
      const back = ease(P, 0.02, 0.12);
      const extend = ease(P, 0.12, 0.19);
      follow = ease(P, 0.2, 0.5);
      thighA = 0.05 * back * (1 - extend) - 0.95 * follow + 0.25 * up;
      flex = 0.7 * back * (1 - extend) + 0.5 * up;
      h.visible = P > 0.004 && follow < 0.999;
    } else {
      // sin movimiento: no hay patada, solo el balón
      h.visible = false;
    }
    h.position.set(
      hipRest.x - follow * 2.2 * sc + up * 0.8 * sc,
      hipRest.y + follow * 1.4 * sc + up * 5 * sc,
      hipRest.z + follow * 0.6 - up * 1.5 * sc,
    );
    // la pierna barre en diagonal (hacia atrás y al fondo en el impulso, adelante y hacia la cámara en el remate),
    // no paralela a la pantalla: así el impulso se queda dentro del cuadro y la patada tiene profundidad
    // en el golpe los ángulos valen 0, así que el cambio de eje no se nota
    const swing = follow > 0 ? axes.follow : axes.back;
    h.quaternion.setFromAxisAngle(swing, thighA);
    kn.position.copy(kneeLocal);
    kn.quaternion.setFromAxisAngle(swing, flex);
    c.position.set(-k.x, -k.y, -k.z);
    c.quaternion.copy(tmp.qRest);
    c.scale.setScalar(sc);
    // el muslo va de la rodilla a la cadera (y sigue hacia arriba, fuera del cuadro)
    dir.copy(kneeLocal).negate().normalize();
    th.position.copy(kneeLocal);
    th.quaternion.setFromUnitVectors(Y, dir);
    th.scale.set(sc, kneeLocal.length(), sc * 0.9);
  });

  if (!obj) return null;
  return (
    <group ref={hip}>
      <group ref={thigh}>
        <mesh geometry={geo.thigh} castShadow>
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
        <mesh geometry={geo.shorts}>
          <meshStandardMaterial color="#111614" roughness={0.75} />
        </mesh>
      </group>
      <group ref={knee}>
        <group ref={content}>
          <primitive object={obj} />
          <Shin collar={collar} ribs={ribs} />
        </group>
      </group>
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
  const shared = useRef<Shared>({ progress: 0, pointer: new THREE.Vector2(), mobile: false, ball: new THREE.Vector3(2.1, PITCH_Y + R, 0), scale: 1, smooth: 0 });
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
        {/* la marca, gigante y difuminada, detrás de la escena */}
        <p
          data-hero="ghost"
          aria-hidden
          className="display pointer-events-none absolute inset-x-0 top-[12svh] select-none text-center text-[34vw] leading-[0.8] tracking-[-0.02em] text-transparent md:top-[8svh] md:text-[25vw]"
          style={{ WebkitTextStroke: "1.5px rgba(242,232,213,0.16)", backgroundImage: "linear-gradient(180deg, rgba(242,232,213,0.07), rgba(242,232,213,0) 75%)", WebkitBackgroundClip: "text", backgroundClip: "text" }}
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
        {/* viñeta: la escena queda iluminada al centro y el texto de abajo se lee sobre oscuro */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(95% 75% at 50% 42%, transparent 35%, rgba(7,16,11,0.55) 75%, #07100b 100%), linear-gradient(0deg, rgba(7,16,11,0.9) 0%, rgba(7,16,11,0.35) 24%, transparent 42%)",
          }}
        />
      </div>

      {/* en móvil el texto va abajo: degradado para leerlo sobre el césped */}
      <div aria-hidden className="pointer-events-none sticky top-0 -mt-[100svh] h-svh bg-gradient-to-t from-night via-night/70 via-45% to-transparent to-70% md:hidden" />
      <div className="relative z-10 -mt-[100svh]">
        {/* Pantalla 1: hero */}
        {/* la escena manda en el centro; el texto se arrima a las esquinas de abajo */}
        <div className="wrap relative flex h-svh flex-col justify-end pb-[12svh] md:pb-[7svh]">
          <div ref={heroText} className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-[340px]">
              <p data-hero="eyebrow" className="eyebrow">Diseñado en Medellín</p>
              <h1 className="display mt-3 text-[clamp(2.2rem,3.4vw,3.2rem)] leading-[0.92]">
                <span data-hero="title" className="block">Equipamiento de fútbol</span>
              </h1>
              <p data-hero="body" className="mt-3 text-sm text-chalk-2">Camisetas, guayos y balones de marca propia. Envío a toda Colombia.</p>
            </div>
            <div data-hero="cta" className="flex flex-wrap items-center gap-x-6 gap-y-3 md:flex-row-reverse">
              <Link href="/tienda" className="btn btn-primary">
                Ver la tienda <IconArrow size={18} />
              </Link>
              <Link href="/personaliza" className="text-sm font-semibold text-chalk-2 underline decoration-chalk/30 underline-offset-4 transition-colors duration-200 hover:text-chalk hover:decoration-chalk">
                Diseñar mi camiseta
              </Link>
            </div>
          </div>
          <ScrollHint hidden={scrolled} className="absolute inset-x-0 bottom-[3svh] hidden lg:flex" />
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
