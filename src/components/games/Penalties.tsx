"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import Burst, { type BurstApi } from "./Burst";
import FitCamera from "./FitCamera";
import Goal, { GOAL_H, GOAL_W, type NetImpact } from "./Goal";
import Stadium from "./Stadium";
import { Pitch, StudioEnv, useProductModel } from "../three/shared";
import { blend, loadPlayer, POSES, runPose, type PlayerRig, type Pose } from "@/three/player";
import { useGameSession } from "./useGameSession";
import ResultModal from "./ResultModal";
import { GAMES, penaltyKeeper, SHOOTOUT_LEVELS, type Level } from "@/lib/games";
import { toApp } from "@/lib/embed";
import { sfx } from "@/lib/sound";

const RULES = GAMES.penaltis;
const SPOT = new THREE.Vector3(0, 0.11, 11);
const KEEPER_Z = 0.35;
const PHASES = [["aim", "Apunta"], ["charge", "Carga"], ["flight", "Remate"], ["result", "Resultado"]] as const;

type Phase = "aim" | "charge" | "flight" | "result";
type Outcome = "gol" | "atajada" | "afuera" | "palo" | "nubes";

type GameState = {
  phase: Phase;
  aim: THREE.Vector3;
  power: number;
  chargeT: number;
  shot: { from: THREE.Vector3; to: THREE.Vector3; curve: number; T: number; t: number } | null;
  keeper: { x: number; y: number; tx: number; ty: number; speed: number; delay: number; dive: number; reach: number };
  streak: number;
  best: number;
  history: number[]; // conteo por zona (3x2)
  outcome: Outcome | null;
};

const zoneOf = (x: number, y: number) => (x < -1.2 ? 0 : x > 1.2 ? 2 : 1) + (y > 1.2 ? 3 : 0);
const zoneCenter = (z: number): [number, number] => [[-2.6, 0, 2.6][z % 3], z >= 3 ? 1.8 : 0.6];

/** Modo tanda: un solo cobro cuando es tu turno; el resultado lo maneja la tanda */
export type MatchTurn = { active: boolean; level: Level; onResult: (goal: boolean) => void };

type Fx = { cheer: React.MutableRefObject<number>; shake: React.MutableRefObject<number>; impact: React.MutableRefObject<NetImpact | null>; burst: React.MutableRefObject<BurstApi | null> };

const KEEPER_KIT = { shirt: "#e8622c", sleeves: "#111614", shorts: "#111614", socks: "#e8622c", boots: "#111614", accent: "#d7ff3a" };
const KEEPER_GLOVES = { palm: "#e9e4d8", back: "#d7ff3a", accent: "#111614" };

/** Arquero real con esqueleto: se balancea listo, se lanza hacia donde decidió la IA y reacciona al resultado */
function Keeper({ gs }: { gs: React.MutableRefObject<GameState> }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const [rig, setRig] = useState<PlayerRig | null>(null);
  const resultT = useRef(0);
  const standUp = useRef(0);
  useEffect(() => {
    let alive = true;
    loadPlayer(KEEPER_KIT, { gloves: KEEPER_GLOVES }).then((r) => {
      if (!alive) return;
      r.object.traverse((o) => ((o as THREE.Mesh).isMesh && ((o as THREE.Mesh).castShadow = true)));
      r.apply(POSES.ready);
      setRig(r);
    });
    return () => {
      alive = false;
    };
  }, []);
  useFrame((state, dt) => {
    const g = gs.current;
    const k = g.keeper;
    if (!root.current || !body.current) return;
    const t = state.clock.elapsedTime;
    root.current.position.set(k.x, 0, KEEPER_Z);
    // en reposo se balancea de lado a lado
    if (g.phase === "aim" || g.phase === "charge") root.current.position.x = Math.sin(t * 1.6) * 0.35;
    resultT.current = g.phase === "result" ? resultT.current + dt : 0;
    // después del resultado se levanta (o se queda un momento en el piso si le hicieron gol)
    const getUp = g.phase === "result" ? THREE.MathUtils.smoothstep(resultT.current, g.outcome === "gol" ? 0.55 : 0.3, g.outcome === "gol" ? 1.1 : 0.75) : 0;
    standUp.current = THREE.MathUtils.damp(standUp.current, getUp, 10, dt);
    const lean = THREE.MathUtils.clamp(-k.x * 0.32, -1.25, 1.25) * k.dive * (1 - standUp.current);
    body.current.rotation.z = lean;
    const jump = g.phase === "result" && g.outcome === "atajada" ? Math.max(0, Math.sin(resultT.current * 7)) * 0.12 * standUp.current : 0;
    body.current.position.y = Math.max(0, (k.y - 1) * 0.6) * k.dive * (1 - standUp.current) + jump;
    if (!rig) return;
    let pose: Pose;
    if (g.phase === "aim" || g.phase === "charge") {
      // listo: rebota sobre las puntas y mueve los pies al ritmo del balanceo
      const bob = Math.sin(t * 6) * 0.5 + 0.5;
      pose = blend([POSES.ready, 1], [runPose(t * 3.2, 0.18), 1], [{ drop: 0.03 * bob }, 1]);
    } else if (g.phase === "flight") {
      pose = blend([POSES.ready, 1 - k.dive], [POSES.dive, k.dive]);
    } else {
      const react = g.outcome === "atajada" ? POSES.celebrate : g.outcome === "gol" ? POSES.dismay : POSES.idle;
      pose = blend([POSES.dive, 1 - standUp.current], [react, standUp.current]);
    }
    rig.apply(pose, dt, g.phase === "flight" ? 16 : 9);
  });
  return (
    <group ref={root} rotation-y={0}>
      <group ref={body}>{rig && <primitive object={rig.object} />}</group>
    </group>
  );
}

function Ball({ gs, fx }: { gs: React.MutableRefObject<GameState>; fx: Fx }) {
  const obj = useProductModel("ball", { kind: "soccer", primary: "#d7ff3a", secondary: "#111614", seam: "#9cba1f" }, 0.22);
  const ref = useRef<THREE.Group>(null);
  const prev = useRef(new THREE.Vector3().copy(SPOT));
  const p = useMemo(() => new THREE.Vector3(), []);
  const axis = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const into = useRef(0);
  useFrame((state, dt) => {
    if (!ref.current) return;
    const g = gs.current;
    const s = g.shot;
    if (!s || g.phase === "aim" || g.phase === "charge") {
      ref.current.position.copy(SPOT);
      prev.current.copy(SPOT);
      into.current = 0;
      return;
    }
    const t = Math.min(1, s.t / s.T);
    p.lerpVectors(s.from, s.to, t);
    p.x += Math.sin(t * Math.PI) * s.curve;
    p.y += Math.sin(t * Math.PI) * 0.35 * (1 - t * 0.6);
    // gol: el balón sigue hasta el fondo de la red y la infla
    if (g.phase === "result" && g.outcome === "gol") {
      if (into.current === 0) {
        fx.impact.current = { x: s.to.x, y: Math.min(s.to.y, GOAL_H * 0.8), time: state.clock.elapsedTime, strength: 0.8 + (1.05 - s.T) };
        fx.shake.current = 0.18;
      }
      into.current = Math.min(1, into.current + dt * 3);
      const e = 1 - (1 - into.current) ** 3;
      p.z -= e * 1.55;
      p.y = THREE.MathUtils.lerp(p.y, Math.max(0.11, p.y * 0.45), e);
    }
    // gira según la distancia recorrida (rueda de verdad, no da vueltas fijas)
    const d = p.distanceTo(prev.current);
    if (d > 1e-5) {
      axis.subVectors(p, prev.current).cross(THREE.Object3D.DEFAULT_UP).normalize().negate();
      q.setFromAxisAngle(axis, d / 0.11 + s.curve * 0.02);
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

/** Temblor de cámara corto (gol, palo) */
const PEN_LOOK: [number, number, number] = [0, 1.1, 0];

function CameraShake({ shake }: { shake: React.MutableRefObject<number> }) {
  const { camera } = useThree();
  useFrame((state, dt) => {
    const base = (camera.userData.base as THREE.Vector3 | undefined) ?? camera.position;
    const a = shake.current;
    if (a <= 0 && camera.userData.shaken === false) return;
    camera.userData.shaken = a > 0;
    shake.current = Math.max(0, a - dt * 0.6);
    const t = state.clock.elapsedTime;
    camera.position.set(base.x + Math.sin(t * 61) * a * 0.25, base.y + Math.sin(t * 47) * a * 0.18, base.z);
  });
  return null;
}

function AimMarker({ gs }: { gs: React.MutableRefObject<GameState> }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.set(gs.current.aim.x, gs.current.aim.y, 0.02);
    ref.current.visible = gs.current.phase === "aim" || gs.current.phase === "charge";
    const s = 1 + (gs.current.phase === "charge" ? gs.current.power * 0.6 : 0);
    ref.current.scale.setScalar(s);
  });
  return (
    <mesh ref={ref}>
      <ringGeometry args={[0.16, 0.22, 32]} />
      <meshBasicMaterial color="#8fd64a" toneMapped={false} />
    </mesh>
  );
}

function Logic({ gs, fx, onOutcome }: { gs: React.MutableRefObject<GameState>; fx: Fx; onOutcome: (o: Outcome) => void }) {
  const { camera, pointer, raycaster } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const g = gs.current;
    if (g.phase === "aim" || g.phase === "charge") {
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        g.aim.set(THREE.MathUtils.clamp(hit.x, -GOAL_W / 2 - 0.6, GOAL_W / 2 + 0.6), THREE.MathUtils.clamp(hit.y, 0.15, GOAL_H + 0.5), 0);
      }
    }
    if (g.phase === "charge") {
      g.chargeT += dt;
      // la barra sube y baja: soltar en el punto justo es parte del reto
      g.power = 0.5 - 0.5 * Math.cos(g.chargeT * 2.6);
    }
    if (g.phase === "flight" && g.shot) {
      const s = g.shot;
      s.t += dt;
      const k = g.keeper;
      // el arquero reacciona después de un pequeño retraso
      if (s.t > k.delay) {
        k.dive = Math.min(1, k.dive + dt * 3.2);
        const dx = k.tx - k.x, dy = k.ty - k.y;
        const d = Math.hypot(dx, dy);
        const step = Math.min(d, k.speed * dt);
        if (d > 1e-3) {
          k.x += (dx / d) * step;
          k.y += (dy / d) * step;
        }
      }
      const t = s.t / s.T;
      // cruce de la línea del arquero
      if (t >= (11 - KEEPER_Z) / 11 && !g.outcome) {
        const bx = s.to.x, by = s.to.y;
        const reach = k.reach;
        const handY = 1.2 + (k.y - 1) * 0.9 * k.dive;
        const dist = Math.hypot(bx - k.x, by - handY);
        const insideX = Math.abs(bx) < GOAL_W / 2 - 0.05;
        const insideY = by < GOAL_H - 0.05;
        let o: Outcome;
        if (by > GOAL_H + 0.25) o = "nubes";
        else if ((Math.abs(Math.abs(bx) - GOAL_W / 2) < 0.16 && by < GOAL_H + 0.1) || (Math.abs(by - GOAL_H) < 0.14 && Math.abs(bx) < GOAL_W / 2)) o = "palo";
        else if (!insideX || !insideY) o = "afuera";
        else if (dist < reach) o = "atajada";
        else o = "gol";
        g.outcome = o;
        if (o === "atajada") {
          // chispas donde el guante toca el balón
          fx.burst.current?.fire(bx, by, KEEPER_Z, { colors: ["#f4f1ea", "#e3b04b", "#d7ff3a"], count: 34, speed: 2.4, up: 1.4, gravity: 3, life: 0.6, size: 0.07 });
          s.to.set(bx + (bx - k.x) * 2, by * 0.3, 3);
        }
        if (o === "palo") s.to.set(bx * 1.1, by, 4);
      }
      if (t >= 1) {
        g.phase = "result";
        onOutcome(g.outcome ?? "afuera");
      }
    }
  });
  return null;
}

export default function Penalties({ match }: { match?: MatchTurn } = {}) {
  const session = useGameSession("penaltis");
  const gs = useRef<GameState>({
    phase: "aim",
    aim: new THREE.Vector3(0, 1.2, 0),
    power: 0,
    chargeT: 0,
    shot: null,
    keeper: { x: 0, y: 1, tx: 0, ty: 1, speed: 7, delay: 0.2, dive: 0, reach: 0.78 },
    streak: 0,
    best: 0,
    history: [1, 1, 1, 1, 1, 1],
    outcome: null,
  });
  const [ui, setUi] = useState({ streak: 0, best: 0, message: "", power: 0, phase: "aim" as Phase, shots: 0 });
  const [modal, setModal] = useState(false);
  const matchRef = useRef(match);
  matchRef.current = match;
  // en pantallas táctiles el texto de ayuda habla del dedo, no del ratón
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia("(pointer: coarse)").matches), []);
  const fx: Fx = { cheer: useRef(0), shake: useRef(0), impact: useRef<NetImpact | null>(null), burst: useRef<BurstApi | null>(null) };
  const powerBar = useRef<HTMLDivElement>(null);
  // en celular la barra va arriba y horizontal: abajo a la derecha la tapaba el dedo
  const powerBarH = useRef<HTMLDivElement>(null);
  const powerPct = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!match) session.start();
    let id = 0;
    const loop = () => {
      const pw = gs.current.power;
      if (powerBar.current) powerBar.current.style.transform = `scaleY(${pw})`;
      if (powerBarH.current) powerBarH.current.style.transform = `scaleX(${pw})`;
      if (powerPct.current) powerPct.current.textContent = `${Math.round(pw * 100)}%`;
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function down() {
    const g = gs.current;
    if (g.phase !== "aim" || modal || (match && !match.active)) return;
    g.phase = "charge";
    g.chargeT = 0;
    setUi((u) => ({ ...u, phase: "charge", message: "" }));
  }

  function up() {
    const g = gs.current;
    if (g.phase !== "charge") return;
    const p = g.power;
    const streak = g.streak;
    // imprecisión: más potencia = más rápido pero menos control
    const diff = penaltyKeeper(streak, p);
    const spread = diff.spread;
    const to = new THREE.Vector3(g.aim.x + (Math.random() - 0.5) * spread * 2, g.aim.y + (Math.random() - 0.5) * spread + (p > 0.88 ? (p - 0.88) * 9 : 0), 0);
    const T = THREE.MathUtils.lerp(1.05, 0.48, p);
    const curve = (Math.random() - 0.5) * 0.6;
    g.shot = { from: SPOT.clone(), to, curve, T, t: 0 };
    g.outcome = null;

    // IA del arquero: lee el tiro o adivina según tu historial
    const zone = zoneOf(to.x, to.y);
    const lv = match ? SHOOTOUT_LEVELS[match.level].keeper : null;
    const read = lv ? lv.read : diff.read;
    let tx: number, ty: number;
    if (Math.random() < read) {
      tx = to.x;
      ty = to.y;
    } else {
      const total = g.history.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let pick = 0;
      for (let i = 0; i < 6; i++) {
        r -= g.history[i];
        if (r <= 0) {
          pick = i;
          break;
        }
      }
      [tx, ty] = zoneCenter(pick);
    }
    g.history[zone] += 1.5;
    g.keeper = { ...g.keeper, tx, ty, speed: lv ? lv.speed : diff.speed, delay: lv ? lv.delay : diff.delay, reach: lv ? lv.reach : diff.reach, dive: 0 };
    g.phase = "flight";
    // pasto y tierra que salta del punto penal
    fx.burst.current?.fire(SPOT.x, 0.05, SPOT.z, { colors: ["#3f8a43", "#5fae4f", "#2d6b33", "#b9a27a"], count: 34, speed: 1.4, up: 1.9, gravity: 7, life: 0.8, size: 0.085 });
    sfx.kick();
    setUi((u) => ({ ...u, phase: "flight" }));
  }

  async function onOutcome(o: Outcome) {
    const g = gs.current;
    toApp({ type: "event", game: "penaltis", event: o });
    const msg = { gol: "¡GOOOL!", atajada: "¡Atajada!", afuera: "Afuera", palo: "¡Palo!", nubes: "A las nubes" }[o];
    if (o === "gol") {
      g.streak++;
      g.best = Math.max(g.best, g.streak);
      fx.cheer.current = 1;
      sfx.roar(0.8 + g.streak * 0.08);
    } else {
      g.streak = 0;
      if (o === "palo") fx.shake.current = 0.12;
      sfx.groan();
    }
    setUi((u) => ({ ...u, streak: g.streak, best: g.best, message: msg, phase: "result", shots: u.shots + 1 }));
    if (matchRef.current) {
      // en la tanda: se ve el resultado y la tanda decide qué sigue
      setTimeout(() => {
        g.phase = "aim";
        g.shot = null;
        g.keeper = { ...g.keeper, x: 0, y: 1, dive: 0 };
        setUi((u) => ({ ...u, phase: "aim", message: "" }));
        matchRef.current?.onResult(o === "gol");
      }, 1500);
      return;
    }
    if (g.streak >= RULES.goal) {
      sfx.whistle(3);
      await session.finish(g.streak);
      setModal(true);
      return;
    }
    setTimeout(() => {
      g.phase = "aim";
      g.shot = null;
      g.keeper = { ...g.keeper, x: 0, y: 1, dive: 0 };
      setUi((u) => ({ ...u, phase: "aim", message: "" }));
    }, 1500);
  }

  async function quit() {
    if (gs.current.best > 0) await session.finish(gs.current.best);
    setModal(true);
  }

  function retry() {
    const g = gs.current;
    g.streak = 0;
    g.best = 0;
    g.phase = "aim";
    g.shot = null;
    g.keeper = { ...g.keeper, x: 0, y: 1, dive: 0 };
    setUi({ streak: 0, best: 0, message: "", power: 0, phase: "aim", shots: 0 });
    setModal(false);
    session.start();
  }

  return (
    <div className="relative h-svh select-none overflow-hidden bg-night" onPointerDown={down} onPointerUp={up} style={{ touchAction: "none" }}>
      <Canvas frameloop={match && !match.active ? "demand" : "always"} shadows="percentage" dpr={[1, 1.75]} camera={{ position: [0, 1.7, 15.5], fov: 38 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping }} onCreated={({ camera }) => camera.lookAt(0, 1.1, 0)}>
        <FitCamera halfWidth={GOAL_W / 2 + 0.7} planeZ={0} lookAt={PEN_LOOK} rise={0.12} />
        <color attach="background" args={["#050a07"]} />
        <fog attach="fog" args={["#050a07", 22, 52]} />
        <StudioEnv intensity={0.35} />
        <hemisphereLight args={["#bcd3ff", "#0d2414", 0.35]} />
        <directionalLight position={[4, 12, 14]} intensity={1.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={6} shadow-camera-bottom={-2} />
        <Stadium
          back={-15}
          side={20}
          cheer={fx.cheer}
          towers={[
            { position: [-17, 15, -6], target: [0, 0, 3] },
            { position: [17, 15, -6], target: [0, 0, 3] },
            { position: [-18, 15, 24], target: [0, 0.5, 1] },
            { position: [18, 15, 24], target: [0, 0.5, 1] },
          ]}
        />
        <Pitch y={0} box={{ z: 0, dir: 1 }} />
        <Goal impact={fx.impact} />
        <Keeper gs={gs} />
        <Ball gs={gs} fx={fx} />
        <CameraShake shake={fx.shake} />
        <AimMarker gs={gs} />
        <Logic gs={gs} fx={fx} onOutcome={onOutcome} />
        <Burst api={fx.burst} />
      </Canvas>

      {/* HUD (en la tanda lo pone la tanda) */}
      {!match && (
      <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+12px)]">
        <div className="wrap flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">Racha de penaltis</p>
            <div className="mt-2 flex gap-1.5" aria-label={`Racha: ${ui.streak} de ${RULES.goal}`}>
              {Array.from({ length: RULES.goal }).map((_, i) => (
                <span key={i} className={`size-5 rounded-full border-2 transition-[background-color,transform] duration-300 ${i < ui.streak ? "scale-110 border-gold bg-gold" : "border-chalk/40"}`} />
              ))}
            </div>
            <p className="mt-2 text-sm text-chalk-2">
              Mejor racha: {ui.best} · Tiros: {ui.shots}
            </p>
            <ol className="mt-3 hidden flex-wrap gap-1 text-[11px] font-semibold uppercase tracking-wider sm:flex" aria-label="Fase del tiro">
              {PHASES.map(([id, label]) => (
                <li
                  key={id}
                  aria-current={ui.phase === id ? "step" : undefined}
                  className={`rounded-full px-2 py-1 transition-[background-color,color] sm:px-2.5 duration-200 ${ui.phase === id ? "bg-chalk text-night" : "bg-night/60 text-chalk/50"}`}
                >
                  {label}
                </li>
              ))}
            </ol>
          </div>
          <button className="btn btn-ghost pointer-events-auto shrink-0 bg-night/60 !min-h-10 !px-4 !text-sm backdrop-blur sm:!min-h-12 sm:!px-6" onPointerDown={(e) => e.stopPropagation()} onClick={quit}>
            Terminar
          </button>
        </div>
      </div>
      )}

      {touch ? (
        <div className={`pointer-events-none absolute inset-x-0 ${match ? "top-[calc(var(--nav-h)+150px)]" : "top-[calc(var(--nav-h)+132px)] sm:top-[calc(var(--nav-h)+176px)]"} transition-opacity duration-200 ${ui.phase === "charge" ? "opacity-100" : "opacity-60"}`} aria-hidden>
          <div className="wrap">
            <div className="flex items-baseline justify-between text-[11px] font-semibold uppercase tracking-wider text-chalk-2">
              <span>Potencia</span>
              <span ref={powerPct} className="display text-lg tabular-nums text-chalk">0%</span>
            </div>
            <div className="relative mt-1 h-3 overflow-hidden rounded-full border border-chalk/30 bg-night/60">
              <div ref={powerBarH} className="h-full w-full origin-left bg-[linear-gradient(to_right,#26874c_0%,#8fd64a_70%,#9e2b3a_92%)]" style={{ transform: "scaleX(0)" }} />
              {/* desde aquí el balón se va por encima */}
              <span className="absolute inset-y-0 left-[88%] w-px bg-chalk/70" />
            </div>
          </div>
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-8 right-[max(16px,calc((100vw-var(--wrap))/2))] flex h-48 w-4 items-end overflow-hidden rounded-full border border-chalk/30 bg-night/60" aria-hidden>
          <div ref={powerBar} className="h-full w-full origin-bottom bg-[linear-gradient(to_top,#26874c_0%,#8fd64a_70%,#9e2b3a_92%)]" style={{ transform: "scaleY(0)" }} />
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-8 text-center">
        {ui.message ? (
          <p key={ui.message + ui.shots} className="display animate-[heroIn_400ms_var(--ease-out-quint)_both] text-7xl md:text-9xl">
            {ui.message}
          </p>
        ) : ui.phase === "flight" ? null : (
          <p className="mx-auto max-w-sm rounded-full bg-night/70 px-5 py-2 text-sm text-chalk-2 backdrop-blur">
            {ui.phase === "charge" ? "Suelta para patear (arriba del todo se va por encima)" : (touch ? "Apunta con el dedo · Mantén presionado para cargar" : "Apunta con el ratón · Mantén presionado para cargar")}
          </p>
        )}
      </div>

      {!match && <ResultModal open={modal} title="Racha de penaltis" score={gs.current.best} unit="goles seguidos" goal={RULES.goal} result={session.result} onRetry={retry} />}
    </div>
  );
}
