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

const RULES = GAMES.penaltis;
const SPOT = new THREE.Vector3(0, 0.11, 11);
const KEEPER_Z = 0.35;

type Phase = "aim" | "charge" | "flight" | "result";
type Outcome = "gol" | "atajada" | "afuera" | "palo" | "nubes";

type GameState = {
  phase: Phase;
  aim: THREE.Vector3;
  power: number;
  chargeT: number;
  shot: { from: THREE.Vector3; to: THREE.Vector3; curve: number; T: number; t: number } | null;
  keeper: { x: number; y: number; tx: number; ty: number; speed: number; delay: number; dive: number };
  streak: number;
  best: number;
  history: number[]; // conteo por zona (3x2)
  outcome: Outcome | null;
};

const zoneOf = (x: number, y: number) => (x < -1.2 ? 0 : x > 1.2 ? 2 : 1) + (y > 1.2 ? 3 : 0);
const zoneCenter = (z: number): [number, number] => [[-2.6, 0, 2.6][z % 3], z >= 3 ? 1.8 : 0.6];

function Keeper({ gs }: { gs: React.MutableRefObject<GameState> }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const jersey = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e8622c", roughness: 0.7 }), []);
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8a5a3c", roughness: 0.8 }), []);
  const glove = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d7ff3a", roughness: 0.6 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#111614", roughness: 0.8 }), []);
  useFrame((state) => {
    const k = gs.current.keeper;
    if (!root.current || !body.current) return;
    root.current.position.set(k.x, 0, KEEPER_Z);
    // inclinación del lanzamiento
    const lean = THREE.MathUtils.clamp(-k.x * 0.32, -1.25, 1.25) * k.dive;
    body.current.rotation.z = lean;
    body.current.position.y = Math.max(0, (k.y - 1) * 0.6) * k.dive + (gs.current.phase === "aim" ? Math.abs(Math.sin(state.clock.elapsedTime * 3)) * 0.04 : 0);
    // en reposo se balancea de lado a lado
    if (gs.current.phase === "aim" || gs.current.phase === "charge") root.current.position.x = Math.sin(state.clock.elapsedTime * 1.6) * 0.35;
  });
  return (
    <group ref={root}>
      <group ref={body}>
        <mesh position={[0, 1.25, 0]} material={jersey} castShadow>
          <capsuleGeometry args={[0.24, 0.55, 6, 12]} />
        </mesh>
        <mesh position={[0, 1.82, 0]} material={skin} castShadow>
          <sphereGeometry args={[0.15, 16, 16]} />
        </mesh>
        <mesh position={[-0.13, 0.5, 0]} material={dark} castShadow>
          <capsuleGeometry args={[0.1, 0.6, 4, 8]} />
        </mesh>
        <mesh position={[0.13, 0.5, 0]} material={dark} castShadow>
          <capsuleGeometry args={[0.1, 0.6, 4, 8]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.36, 1.5, 0]} rotation-z={s * 2.3}>
            <mesh position={[0, 0.32, 0]} material={jersey} castShadow>
              <capsuleGeometry args={[0.07, 0.5, 4, 8]} />
            </mesh>
            <mesh position={[0, 0.66, 0]} material={glove} castShadow>
              <sphereGeometry args={[0.11, 12, 12]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function Ball({ gs }: { gs: React.MutableRefObject<GameState> }) {
  const obj = useProductModel("ball", { kind: "soccer", primary: "#d7ff3a", secondary: "#111614", seam: "#9cba1f" }, 0.22);
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ref.current) return;
    const s = gs.current.shot;
    if (!s || gs.current.phase === "aim" || gs.current.phase === "charge") {
      ref.current.position.copy(SPOT);
      return;
    }
    const t = Math.min(1, s.t / s.T);
    const p = new THREE.Vector3().lerpVectors(s.from, s.to, t);
    p.x += Math.sin(t * Math.PI) * s.curve;
    p.y += Math.sin(t * Math.PI) * 0.35 * (1 - t * 0.6);
    ref.current.position.copy(p);
    ref.current.rotation.x -= 0.4;
    ref.current.rotation.y += s.curve * 0.1;
  });
  if (!obj) return null;
  return (
    <group ref={ref}>
      <primitive object={obj} />
    </group>
  );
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

function Logic({ gs, onOutcome }: { gs: React.MutableRefObject<GameState>; onOutcome: (o: Outcome) => void }) {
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
        const reach = 0.78 + Math.min(g.streak, 6) * 0.04;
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
        if (o === "atajada") s.to.set(bx + (bx - k.x) * 2, by * 0.3, 3);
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

export default function Penalties() {
  const session = useGameSession("penaltis");
  const gs = useRef<GameState>({
    phase: "aim",
    aim: new THREE.Vector3(0, 1.2, 0),
    power: 0,
    chargeT: 0,
    shot: null,
    keeper: { x: 0, y: 1, tx: 0, ty: 1, speed: 7, delay: 0.2, dive: 0 },
    streak: 0,
    best: 0,
    history: [1, 1, 1, 1, 1, 1],
    outcome: null,
  });
  const [ui, setUi] = useState({ streak: 0, best: 0, message: "", power: 0, phase: "aim" as Phase, shots: 0 });
  const [modal, setModal] = useState(false);
  const powerBar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    session.start();
    let id = 0;
    const loop = () => {
      if (powerBar.current) powerBar.current.style.transform = `scaleY(${gs.current.power})`;
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function down() {
    const g = gs.current;
    if (g.phase !== "aim" || modal) return;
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
    const spread = 0.18 + p * 0.25 + streak * 0.02;
    const to = new THREE.Vector3(g.aim.x + (Math.random() - 0.5) * spread * 2, g.aim.y + (Math.random() - 0.5) * spread + (p > 0.88 ? (p - 0.88) * 9 : 0), 0);
    const T = THREE.MathUtils.lerp(1.05, 0.48, p);
    const curve = (Math.random() - 0.5) * 0.6;
    g.shot = { from: SPOT.clone(), to, curve, T, t: 0 };
    g.outcome = null;

    // IA del arquero: lee el tiro o adivina según tu historial
    const zone = zoneOf(to.x, to.y);
    const read = Math.min(0.32 + streak * 0.09 + (1 - p) * 0.2, 0.82);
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
    g.keeper = { ...g.keeper, tx, ty, speed: 6.4 + streak * 0.7, delay: Math.max(0.06, 0.22 - streak * 0.03), dive: 0 };
    g.phase = "flight";
    sfx.kick();
    setUi((u) => ({ ...u, phase: "flight" }));
  }

  async function onOutcome(o: Outcome) {
    const g = gs.current;
    const msg = { gol: "¡GOOOL!", atajada: "¡Atajada!", afuera: "Afuera", palo: "¡Palo!", nubes: "A las nubes" }[o];
    if (o === "gol") {
      g.streak++;
      g.best = Math.max(g.best, g.streak);
      sfx.roar(0.8 + g.streak * 0.08);
    } else {
      g.streak = 0;
      sfx.groan();
    }
    setUi((u) => ({ ...u, streak: g.streak, best: g.best, message: msg, phase: "result", shots: u.shots + 1 }));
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
      <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ position: [0, 1.7, 15.5], fov: 38 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping }} onCreated={({ camera }) => camera.lookAt(0, 1.1, 0)}>
        <color attach="background" args={["#07100b"]} />
        <fog attach="fog" args={["#07100b", 18, 40]} />
        <StudioEnv intensity={0.3} />
        <ambientLight intensity={0.25} />
        <directionalLight position={[5, 10, 12]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} />
        <Floodlight position={[-12, 9, -6]} target={[0, 0, 5]} />
        <Floodlight position={[12, 9, -6]} target={[0, 0, 5]} />
        <Pitch y={0} />
        <Goal />
        <Keeper gs={gs} />
        <Ball gs={gs} />
        <AimMarker gs={gs} />
        <Logic gs={gs} onOutcome={onOutcome} />
      </Canvas>

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+12px)]">
        <div className="wrap flex items-start justify-between">
          <div>
            <p className="eyebrow">Racha de penaltis</p>
            <div className="mt-2 flex gap-1.5" aria-label={`Racha: ${ui.streak} de ${RULES.goal}`}>
              {Array.from({ length: RULES.goal }).map((_, i) => (
                <span key={i} className={`size-5 rounded-full border-2 transition-[background-color,transform] duration-300 ${i < ui.streak ? "scale-110 border-gold bg-gold" : "border-chalk/40"}`} />
              ))}
            </div>
            <p className="mt-2 text-sm text-chalk-2">
              Mejor racha: {ui.best} · Tiros: {ui.shots}
            </p>
          </div>
          <button className="btn btn-ghost pointer-events-auto bg-night/60 backdrop-blur" onPointerDown={(e) => e.stopPropagation()} onClick={quit}>
            Terminar
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-8 right-[max(16px,calc((100vw-var(--wrap))/2))] flex h-48 w-4 items-end overflow-hidden rounded-full border border-chalk/30 bg-night/60" aria-hidden>
        <div ref={powerBar} className="h-full w-full origin-bottom bg-[linear-gradient(to_top,#26874c_0%,#8fd64a_70%,#9e2b3a_92%)]" style={{ transform: "scaleY(0)" }} />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-8 text-center">
        {ui.message ? (
          <p key={ui.message + ui.shots} className="display animate-[heroIn_400ms_var(--ease-out-quint)_both] text-7xl md:text-9xl">
            {ui.message}
          </p>
        ) : (
          <p className="mx-auto max-w-sm rounded-full bg-night/70 px-5 py-2 text-sm text-chalk-2 backdrop-blur">
            {ui.phase === "charge" ? "Suelta para patear (arriba del todo se va por encima)" : "Apunta con el ratón · Mantén presionado para cargar"}
          </p>
        )}
      </div>

      <ResultModal open={modal} title="Racha de penaltis" score={gs.current.best} unit="goles seguidos" goal={RULES.goal} result={session.result} onRetry={retry} />
    </div>
  );
}
