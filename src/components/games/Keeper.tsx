"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import Goal, { GOAL_H, GOAL_W } from "./Goal";
import { Floodlight, Pitch, StudioEnv, useProductModel } from "../three/shared";
import { useGameSession } from "./useGameSession";
import ResultModal from "./ResultModal";
import { GAMES } from "@/lib/games";
import { sfx } from "@/lib/sound";

const RULES = GAMES.portero;
const LIVES = 3;

type Shot = { from: THREE.Vector3; to: THREE.Vector3; T: number; t: number; curve: number; dip: number; resolved: boolean; saved: boolean };
type State = { running: boolean; saves: number; conceded: number; shot: Shot | null; wait: number; hands: THREE.Vector3; n: number };

function Gloves({ st }: { st: React.MutableRefObject<State> }) {
  const left = useProductModel("glove", { palm: "#d7ff3a", back: "#111614", accent: "#d7ff3a" }, 0.42);
  const right = useProductModel("glove", { palm: "#d7ff3a", back: "#111614", accent: "#d7ff3a" }, 0.42);
  const ref = useRef<THREE.Group>(null);
  const vel = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    if (!ref.current) return;
    const target = st.current.hands;
    const prev = ref.current.position.clone();
    // los guantes siguen al puntero con un resorte rápido (se sienten con peso, sin retraso molesto)
    ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, target.x, 22, dt);
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, target.y, 22, dt);
    vel.current.subVectors(ref.current.position, prev).divideScalar(Math.max(dt, 1e-3));
    ref.current.rotation.z = THREE.MathUtils.clamp(-vel.current.x * 0.03, -0.5, 0.5);
  });
  if (!left || !right) return null;
  return (
    <group ref={ref} position={[0, 1.2, 0.6]}>
      {/* vemos el dorso de los guantes: el jugador mira hacia el campo */}
      <group position={[-0.24, 0, 0]} rotation={[0, Math.PI, 0.25]} scale={[-1, 1, 1]}>
        <primitive object={left} />
      </group>
      <group position={[0.24, 0, 0]} rotation={[0, Math.PI, -0.25]}>
        <primitive object={right} />
      </group>
    </group>
  );
}

function Ball({ st }: { st: React.MutableRefObject<State> }) {
  const obj = useProductModel("ball", { kind: "soccer", primary: "#f4f1ea", secondary: "#7a1f2b", seam: "#c9c1ad" }, 0.22);
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const s = st.current.shot;
    ref.current.visible = !!s;
    if (!s) return;
    const t = Math.min(1, s.t / s.T);
    const p = new THREE.Vector3().lerpVectors(s.from, s.to, t);
    p.x += Math.sin(t * Math.PI) * s.curve;
    p.y += Math.sin(t * Math.PI) * 0.6 - s.dip * t * t;
    ref.current.position.copy(p);
    ref.current.rotation.x += 0.35;
  });
  if (!obj) return null;
  return (
    <group ref={ref}>
      <primitive object={obj} />
    </group>
  );
}

function Logic({ st, onEvent }: { st: React.MutableRefObject<State>; onEvent: (e: "save" | "goal" | "miss") => void }) {
  const { camera, pointer, raycaster } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const g = st.current;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) g.hands.set(THREE.MathUtils.clamp(hit.x, -GOAL_W / 2, GOAL_W / 2), THREE.MathUtils.clamp(hit.y, 0.2, GOAL_H + 0.2), 0.6);
    if (!g.running) return;
    if (!g.shot) {
      g.wait -= dt;
      if (g.wait <= 0) {
        // dificultad progresiva: más rápido, más efecto, más engaño
        const lvl = g.n;
        const T = Math.max(0.52, 1.35 - lvl * 0.045);
        const from = new THREE.Vector3((Math.random() - 0.5) * 14, 0.11, -16 - Math.random() * 4);
        const offTarget = Math.random() < 0.12;
        const to = new THREE.Vector3(
          offTarget ? (Math.random() < 0.5 ? -1 : 1) * (GOAL_W / 2 + 0.6) : (Math.random() - 0.5) * (GOAL_W - 0.6),
          0.25 + Math.random() * (GOAL_H - 0.5),
          0.6,
        );
        const curve = (Math.random() - 0.5) * Math.min(2.4, 0.4 + lvl * 0.12);
        const dip = lvl > 5 && Math.random() < 0.3 ? 0.5 + Math.random() * 0.5 : 0;
        to.y += dip; // la caída final compensa el bote engañoso
        g.shot = { from, to, T, t: 0, curve, dip, resolved: false, saved: false };
        g.n++;
        sfx.kick();
      }
      return;
    }
    const s = g.shot;
    s.t += dt;
    const t = s.t / s.T;
    if (t >= 1 && !s.resolved) {
      s.resolved = true;
      const bx = s.to.x + 0, by = s.to.y - s.dip;
      const dist = Math.hypot(bx - g.hands.x, by - g.hands.y);
      const inside = Math.abs(bx) < GOAL_W / 2 && by < GOAL_H;
      if (!inside) onEvent("miss");
      else if (dist < 0.55) {
        s.saved = true;
        onEvent("save");
      } else onEvent("goal");
    }
    if (t >= 1.25) {
      g.shot = null;
      g.wait = Math.max(0.35, 0.9 - g.n * 0.02);
    }
  });
  return null;
}

export default function Keeper() {
  const session = useGameSession("portero");
  const st = useRef<State>({ running: false, saves: 0, conceded: 0, shot: null, wait: 1, hands: new THREE.Vector3(0, 1.2, 0.6), n: 0 });
  const [ui, setUi] = useState({ saves: 0, conceded: 0, flash: "" as "" | "save" | "goal" | "miss", started: false, n: 0 });
  const [modal, setModal] = useState(false);

  useEffect(() => {
    return () => {
      st.current.running = false;
    };
  }, []);

  async function begin() {
    await session.start();
    st.current = { ...st.current, running: true, saves: 0, conceded: 0, shot: null, wait: 1.2, n: 0 };
    setUi({ saves: 0, conceded: 0, flash: "", started: true, n: 0 });
    setModal(false);
    sfx.whistle();
  }

  async function onEvent(e: "save" | "goal" | "miss") {
    const g = st.current;
    if (e === "save") {
      g.saves++;
      sfx.save();
    } else if (e === "goal") {
      g.conceded++;
      sfx.roar(0.6);
    }
    setUi((u) => ({ ...u, saves: g.saves, conceded: g.conceded, flash: e, n: u.n + 1 }));
    if (g.conceded >= LIVES) {
      g.running = false;
      sfx.whistle(2);
      await session.finish(g.saves);
      setModal(true);
    }
  }

  return (
    <div className="relative h-svh cursor-none select-none overflow-hidden bg-night" style={{ touchAction: "none" }}>
      <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ position: [0, 1.35, 4.2], fov: 62 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping }} onCreated={({ camera }) => camera.lookAt(0, 1.1, -10)}>
        <color attach="background" args={["#07100b"]} />
        <fog attach="fog" args={["#07100b", 14, 34]} />
        <StudioEnv intensity={0.35} />
        <ambientLight intensity={0.3} />
        <directionalLight position={[4, 9, 6]} intensity={2.4} castShadow />
        <Floodlight position={[-14, 10, -22]} target={[0, 0, -6]} />
        <Floodlight position={[14, 10, -22]} target={[0, 0, -6]} />
        <group position={[0, 0, 0.6]} rotation-y={Math.PI}>
          <Goal depth={1.4} />
        </group>
        <Pitch y={0} />
        <Gloves st={st} />
        <Ball st={st} />
        <Logic st={st} onEvent={onEvent} />
      </Canvas>

      <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+12px)]">
        <div className="wrap flex items-start justify-between">
          <div>
            <p className="eyebrow">El muro</p>
            <p className="display mt-1 text-6xl tabular-nums">
              {ui.saves}
              <span className="text-2xl text-chalk-2"> / {RULES.goal} atajadas</span>
            </p>
          </div>
          <div className="flex gap-1.5" aria-label={`Goles recibidos: ${ui.conceded} de ${LIVES}`}>
            {Array.from({ length: LIVES }).map((_, i) => (
              <span key={i} className={`flex size-9 items-center justify-center rounded-full border-2 text-sm font-bold ${i < ui.conceded ? "border-burgundy-2 bg-burgundy-2" : "border-chalk/40"}`}>
                {i < ui.conceded ? "✕" : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      {ui.flash && ui.started && (
        <p key={ui.n} className="display pointer-events-none absolute inset-x-0 bottom-10 animate-[heroIn_350ms_var(--ease-out-quint)_both] text-center text-7xl">
          {ui.flash === "save" ? "¡Atajada!" : ui.flash === "goal" ? "Gol en contra" : "Afuera"}
        </p>
      )}

      {!ui.started && (
        <div className="absolute inset-0 flex cursor-auto items-center justify-center bg-night/70 p-5 backdrop-blur-sm">
          <div className="max-w-md rounded-[28px] border border-line bg-night-2 p-8 text-center">
            <p className="eyebrow">El muro</p>
            <h1 className="display mt-2 text-6xl">Ponte los guantes</h1>
            <p className="mt-3 text-chalk-2">
              Mueve el ratón (o el dedo) para tapar el arco. Ataja {RULES.goal} remates antes de recibir {LIVES} goles y ganas {RULES.percent}% de descuento. Cada vez
              patean más fuerte y con más efecto.
            </p>
            <button className="btn btn-gold mt-6" onClick={begin}>
              Empezar
            </button>
          </div>
        </div>
      )}

      <ResultModal open={modal} title="El muro" score={ui.saves} unit="atajadas" goal={RULES.goal} result={session.result} onRetry={begin} />
    </div>
  );
}
