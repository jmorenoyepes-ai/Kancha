"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import Burst, { type BurstApi } from "./Burst";
import FitCamera from "./FitCamera";
import Goal, { GOAL_H, GOAL_W, type NetImpact } from "./Goal";
import Stadium from "./Stadium";
import { Pitch, StudioEnv, useProductModel } from "../three/shared";
import { loadGlovePair } from "@/three/gltf";
import { blend, loadPlayer, POSES, runPose, type PlayerRig, type Pose } from "@/three/player";
import { useGameSession } from "./useGameSession";
import ResultModal from "./ResultModal";
import { GAMES, SHOOTOUT_LEVELS, type Level } from "@/lib/games";
import { toApp } from "@/lib/embed";
import { sfx } from "@/lib/sound";

const RULES = GAMES.portero;
const LIVES = 3;

type Shot = { from: THREE.Vector3; to: THREE.Vector3; T: number; t: number; curve: number; dip: number; resolved: boolean; saved: boolean };
type Kick = { T: number; curve: number; miss: number; corner: number };
/** kick: en la tanda el remate sale del punto penal con la dificultad elegida */
type State = { running: boolean; saves: number; conceded: number; shot: Shot | null; wait: number; hands: THREE.Vector3; n: number; next: THREE.Vector3; kick?: Kick };
/** Modo tanda: atajas un solo penal cuando es tu turno */
export type SaveTurn = { active: boolean; level: Level; onResult: (saved: boolean) => void };
// punto penal: 11 m delante de la línea del arco (que está en z = 0,6)
const PEN_SPOT = new THREE.Vector3(0, 0.11, 0.6 - 11);
type Fx = { cheer: React.MutableRefObject<number>; impact: React.MutableRefObject<NetImpact | null>; punch: React.MutableRefObject<number>; burst: React.MutableRefObject<BurstApi | null> };

// de dónde sale el próximo remate (se decide antes para que el delantero alcance a perfilarse)
const randomFrom = () => new THREE.Vector3((Math.random() - 0.5) * 14, 0.11, -16 - Math.random() * 4);
const GLOVES = { palm: "#d7ff3a", back: "#111614", accent: "#d7ff3a" };
const STRIKER_KIT = { shirt: "#f2e8d5", sleeves: "#1d6b3c", shorts: "#1d6b3c", socks: "#f2e8d5", boots: "#111614", accent: "#8fd64a" };

function Gloves({ st, fx }: { st: React.MutableRefObject<State>; fx: Fx }) {
  const [pair, setPair] = useState<[THREE.Mesh, THREE.Mesh] | null>(null);
  useEffect(() => {
    let alive = true;
    loadGlovePair(GLOVES).then((p) => {
      if (!alive) return;
      for (const g of p) {
        const h = g.geometry.boundingBox!.getSize(new THREE.Vector3()).y;
        g.scale.setScalar(0.62 / h); // el tamaño visible coincide con el alcance real de la atajada (0,55 m)
      }
      setPair(p);
    });
    return () => {
      alive = false;
    };
  }, []);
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
    // al atajar, los guantes empujan hacia adelante
    fx.punch.current = Math.max(0, fx.punch.current - dt * 4);
    ref.current.position.z = 0.6 - Math.sin(fx.punch.current * Math.PI) * 0.25;
  });
  if (!pair) return null;
  return (
    <group ref={ref} position={[0, 1.2, 0.6]}>
      {/* vemos el dorso de los guantes: el jugador mira hacia el campo */}
      <group position={[-0.27, 0, 0]} rotation={[0.15, 0, 0.18]}>
        <primitive object={pair[0]} />
      </group>
      {/* el par viene uno de dorso y otro de palma: el derecho se gira para que ambos muestren el dorso */}
      <group position={[0.27, 0, 0]} rotation={[0.15, Math.PI, 0.18]}>
        <primitive object={pair[1]} />
      </group>
    </group>
  );
}

/** Delantero rival al fondo: se perfila, toma carrera y remata justo cuando sale el disparo */
function Striker({ st }: { st: React.MutableRefObject<State> }) {
  const [rig, setRig] = useState<PlayerRig | null>(null);
  const root = useRef<THREE.Group>(null);
  const runPhase = useRef(0);
  const pos = useMemo(() => new THREE.Vector3(0, 0, -18), []);
  const want = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    let alive = true;
    loadPlayer(STRIKER_KIT).then((r) => {
      if (!alive) return;
      r.object.traverse((o) => ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).castShadow = true)));
      setRig(r);
    });
    return () => {
      alive = false;
    };
  }, []);
  useFrame((state, dt) => {
    if (!rig || !root.current) return;
    const g = st.current;
    const s = g.shot;
    const kicking = s && s.t < 0.7;
    const ball = kicking ? s.from : g.next;
    dir.set(-ball.x, 0, 0.6 - ball.z).normalize(); // hacia el arco
    let pose: Pose = POSES.idle;
    let back = 2.6; // metros detrás del balón
    if (!g.running && !g.kick) {
      want.set(0, 0, -18);
      back = 0;
    } else if (kicking) {
      // golpeo y seguimiento
      back = 0.35;
      const k = THREE.MathUtils.smoothstep(s.t, 0.12, 0.6);
      pose = blend([POSES.strike, 1 - k], [POSES.idle, k]);
    } else if (!s && g.wait < 0.8) {
      // carrera: de 2,6 m al balón, con la carga de la pierna al final
      const u = 1 - Math.max(0, g.wait) / 0.8;
      back = 0.35 + 2.25 * (1 - u);
      runPhase.current += dt * 14;
      const w = THREE.MathUtils.smoothstep(u, 0.72, 0.95);
      pose = blend([runPose(runPhase.current, 1), 1 - w], [POSES.windup, w]);
    }
    if (g.running || g.kick) want.copy(ball).addScaledVector(dir, -back).setY(0);
    const dist = pos.distanceTo(want);
    // si está lejos de su posición, trota hasta ella
    const kPos = kicking || (!s && g.wait < 0.8) ? 30 : 4;
    pos.x = THREE.MathUtils.damp(pos.x, want.x, kPos, dt);
    pos.z = THREE.MathUtils.damp(pos.z, want.z, kPos, dt);
    if (!kicking && !(!s && g.wait < 0.8) && dist > 0.4) {
      runPhase.current += dt * 11;
      pose = runPose(runPhase.current, Math.min(1, dist / 2));
    }
    root.current.position.copy(pos);
    root.current.rotation.y = Math.atan2(dir.x, dir.z);
    void state;
    rig.apply(pose, dt, 14);
  });
  return <group ref={root}>{rig && <primitive object={rig.object} />}</group>;
}

function Ball({ st, fx }: { st: React.MutableRefObject<State>; fx: Fx }) {
  const obj = useProductModel("ball", { kind: "soccer", primary: "#f4f1ea", secondary: "#7a1f2b", seam: "#c9c1ad" }, 0.22);
  const ref = useRef<THREE.Group>(null);
  const prev = useRef(new THREE.Vector3());
  const p = useMemo(() => new THREE.Vector3(), []);
  const axis = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const hitDone = useRef(false);
  useFrame((state) => {
    if (!ref.current) return;
    const g = st.current;
    const s = g.shot;
    ref.current.visible = !!s || g.running || !!g.kick;
    if (!s) {
      // quieto en el punto del próximo remate
      p.copy(g.next);
      hitDone.current = false;
    } else {
      const t = Math.min(1, s.t / s.T);
      p.lerpVectors(s.from, s.to, t);
      p.x += Math.sin(t * Math.PI) * s.curve;
      p.y += Math.sin(t * Math.PI) * 0.6 - s.dip * t * t;
      const after = Math.max(0, (s.t - s.T) / (s.T * 0.25)); // 0..1 después de llegar al arco
      if (s.resolved && after > 0) {
        if (s.saved) {
          // rebote: sale despedido hacia adelante y arriba
          p.z -= after * 3.2;
          p.y += Math.sin(after * Math.PI) * 0.8;
          p.x += (s.to.x - g.hands.x) * after * 2;
        } else if (Math.abs(s.to.x) < GOAL_W / 2 && s.to.y - s.dip < GOAL_H) {
          // gol: se mete hasta la red y la infla (el arco está girado: x local = -x)
          if (!hitDone.current) {
            hitDone.current = true;
            fx.impact.current = { x: -s.to.x, y: Math.min(s.to.y - s.dip, GOAL_H * 0.8), time: state.clock.elapsedTime, strength: 0.7 };
          }
          const e = 1 - (1 - Math.min(1, after)) ** 3;
          p.z += e * 1.25;
          p.y = THREE.MathUtils.lerp(p.y, Math.max(0.11, p.y * 0.5), e);
        }
      }
    }
    const d = p.distanceTo(prev.current);
    if (d > 1e-5 && d < 2) {
      axis.subVectors(p, prev.current).cross(THREE.Object3D.DEFAULT_UP).normalize().negate();
      q.setFromAxisAngle(axis, d / 0.11);
      ref.current.quaternion.premultiply(q);
    }
    prev.current.copy(p);
    ref.current.position.copy(p);
  });
  if (!obj) return null;
  return (
    <group ref={ref}>
      <primitive object={obj} />
    </group>
  );
}

const KEEPER_LOOK: [number, number, number] = [0, 1.1, -10];

function Logic({ st, fx, onEvent }: { st: React.MutableRefObject<State>; fx: Fx; onEvent: (e: "save" | "goal" | "miss") => void }) {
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
        const k = g.kick;
        const T = k ? k.T * (0.92 + Math.random() * 0.16) : Math.max(0.52, 1.35 - lvl * 0.045);
        const from = g.next.clone();
        g.next = k ? PEN_SPOT.clone() : randomFrom();
        const offTarget = Math.random() < (k ? k.miss : 0.12);
        // en la tanda, los buenos cobradores buscan las esquinas
        const side = Math.random() < 0.5 ? -1 : 1;
        const tx = k && Math.random() < k.corner ? side * (GOAL_W / 2 - 0.35 - Math.random() * 0.6) : (Math.random() - 0.5) * (GOAL_W - 0.6);
        const to = new THREE.Vector3(offTarget ? side * (GOAL_W / 2 + 0.6) : tx, 0.25 + Math.random() * (GOAL_H - 0.5), 0.6);
        const curve = (Math.random() - 0.5) * (k ? k.curve : Math.min(2.4, 0.4 + lvl * 0.12));
        const dip = !k && lvl > 5 && Math.random() < 0.3 ? 0.5 + Math.random() * 0.5 : 0;
        to.y += dip; // la caída final compensa el bote engañoso
        g.shot = { from, to, T, t: 0, curve, dip, resolved: false, saved: false };
        g.n++;
        fx.burst.current?.fire(from.x, 0.05, from.z, { colors: ["#3f8a43", "#5fae4f", "#2d6b33", "#b9a27a"], count: 26, speed: 1.2, up: 1.8, gravity: 7, life: 0.7, size: 0.08 });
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
        fx.burst.current?.fire(bx, by, 0.6, { colors: ["#f4f1ea", "#e3b04b", "#d7ff3a"], count: 36, speed: 2.2, up: 1.3, gravity: 3, life: 0.55, size: 0.045 });
        onEvent("save");
      } else onEvent("goal");
    }
    if (t >= 1.25) {
      g.shot = null;
      g.wait = Math.max(0.35, 0.9 - g.n * 0.02);
      // en la tanda es un solo remate por turno
      if (g.kick) g.running = false;
    }
  });
  return null;
}

export default function Keeper({ match }: { match?: SaveTurn } = {}) {
  const session = useGameSession("portero");
  const st = useRef<State>({ running: false, saves: 0, conceded: 0, shot: null, wait: 1, hands: new THREE.Vector3(0, 1.2, 0.6), n: 0, next: randomFrom() });
  const fx: Fx = { cheer: useRef(0), impact: useRef<NetImpact | null>(null), punch: useRef(0), burst: useRef<BurstApi | null>(null) };
  const [ui, setUi] = useState({ saves: 0, conceded: 0, flash: "" as "" | "save" | "goal" | "miss", started: false, n: 0 });
  const [modal, setModal] = useState(false);
  const matchRef = useRef(match);
  matchRef.current = match;

  useEffect(() => {
    return () => {
      st.current.running = false;
    };
  }, []);

  // tanda: cada vez que te toca atajar, un remate desde el punto penal
  const active = !!match?.active;
  const level = match?.level;
  useEffect(() => {
    if (!level) return;
    const kick = SHOOTOUT_LEVELS[level].kicker;
    st.current = { ...st.current, kick: { ...kick }, next: PEN_SPOT.clone(), running: active, shot: null, wait: 1.3, n: 0 };
    if (active) setUi((u) => ({ ...u, started: true, flash: "" }));
  }, [active, level]);

  async function begin() {
    await session.start();
    st.current = { ...st.current, running: true, saves: 0, conceded: 0, shot: null, wait: 1.2, n: 0, next: randomFrom() };
    setUi({ saves: 0, conceded: 0, flash: "", started: true, n: 0 });
    setModal(false);
    sfx.whistle();
  }

  async function onEvent(e: "save" | "goal" | "miss") {
    const g = st.current;
    toApp({ type: "event", game: "portero", event: e });
    if (e === "save") {
      g.saves++;
      fx.punch.current = 1;
      fx.cheer.current = Math.max(fx.cheer.current, 0.5);
      sfx.save();
    } else if (e === "goal") {
      g.conceded++;
      fx.cheer.current = 1;
      sfx.roar(0.6);
    }
    setUi((u) => ({ ...u, saves: g.saves, conceded: g.conceded, flash: e, n: u.n + 1 }));
    if (matchRef.current) {
      // afuera también cuenta como penal fallado por el rival
      setTimeout(() => matchRef.current?.onResult(e !== "goal"), 1300);
      return;
    }
    if (g.conceded >= LIVES) {
      g.running = false;
      sfx.whistle(2);
      await session.finish(g.saves);
      setModal(true);
    }
  }

  return (
    <div className="relative h-svh cursor-none select-none overflow-hidden bg-night" style={{ touchAction: "none" }}>
      <Canvas frameloop={match && !match.active ? "demand" : "always"} shadows="percentage" dpr={[1, 1.75]} camera={{ position: [0, 1.35, 4.2], fov: 62 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping }} onCreated={({ camera }) => camera.lookAt(0, 1.1, -10)}>
        <FitCamera halfWidth={GOAL_W / 2 + 0.35} planeZ={0.6} lookAt={KEEPER_LOOK} rise={0.05} />
        <color attach="background" args={["#050a07"]} />
        <fog attach="fog" args={["#050a07", 20, 60]} />
        <StudioEnv intensity={0.35} />
        <hemisphereLight args={["#bcd3ff", "#0d2414", 0.35]} />
        <directionalLight position={[4, 12, 8]} intensity={1.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={4} shadow-camera-bottom={-24} />
        <Stadium
          back={-30}
          side={22}
          cheer={fx.cheer}
          towers={[
            { position: [-19, 15, -24], target: [0, 0, -12] },
            { position: [19, 15, -24], target: [0, 0, -12] },
            { position: [-19, 15, 8], target: [0, 0.5, -8] },
            { position: [19, 15, 8], target: [0, 0.5, -8] },
          ]}
        />
        <group position={[0, 0, 0.6]} rotation-y={Math.PI}>
          <Goal depth={1.4} impact={fx.impact} netOpacity={0.22} />
        </group>
        <Pitch y={0} box={{ z: 0.6, dir: -1 }} />
        <Striker st={st} />
        <Gloves st={st} fx={fx} />
        <Ball st={st} fx={fx} />
        <Logic st={st} fx={fx} onEvent={onEvent} />
        <Burst api={fx.burst} />
      </Canvas>

      {!match && (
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
      )}

      {ui.flash && ui.started && (
        <p key={ui.n} className="display pointer-events-none absolute inset-x-0 bottom-10 animate-[heroIn_350ms_var(--ease-out-quint)_both] text-center text-7xl">
          {ui.flash === "save" ? "¡Atajada!" : ui.flash === "goal" ? (match ? "Gol del rival" : "Gol en contra") : "Afuera"}
        </p>
      )}

      {!ui.started && !match && (
        <div className="absolute inset-0 flex cursor-auto items-center justify-center bg-night/70 p-5 backdrop-blur-sm">
          <div className="max-w-md rounded-[28px] border border-line bg-night-2 p-8 text-center">
            <p className="eyebrow">El muro</p>
            <h1 className="display mt-2 text-[2.6rem] sm:text-6xl">Ponte los guantes</h1>
            <p className="mt-3 text-chalk-2">
              Mueve el ratón o arrastra el dedo para tapar el arco. Ataja {RULES.goal} remates antes de recibir {LIVES} goles y ganas {RULES.percent}% de descuento. Cada vez
              patean más fuerte y con más efecto.
            </p>
            <button className="btn btn-gold mt-6" onClick={begin}>
              Empezar
            </button>
          </div>
        </div>
      )}

      {!match && <ResultModal open={modal} title="El muro" score={ui.saves} unit="atajadas" goal={RULES.goal} result={session.result} onRetry={begin} />}
    </div>
  );
}
