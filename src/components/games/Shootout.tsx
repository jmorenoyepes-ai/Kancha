"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { coinToss, GAMES, shootout, shootoutPoints, SHOOTOUT_LEVELS, type Kicks, type Level, type Side } from "@/lib/games";
import { useGameSession } from "./useGameSession";
import ResultModal from "./ResultModal";
import { sfx } from "@/lib/sound";

// los dos juegos quedan montados (cada uno con su escena 3D); solo corre el del turno
const Penalties = dynamic(() => import("./Penalties"), { ssr: false });
const Keeper = dynamic(() => import("./Keeper"), { ssr: false });

const RULES = GAMES.tanda;
const LEVELS = Object.keys(SHOOTOUT_LEVELS) as Level[];
// probabilidad de ganar de un jugador promedio (ver tests/shootout.test.ts)
const ODDS: Record<Level, string> = { facil: "7 de cada 10", medio: "1 de cada 2", dificil: "1 de cada 5", imposible: "1 de cada 70" };
const BLURB: Record<Level, string> = {
  facil: "Arquero lento y cobros suaves al medio.",
  medio: "Arquero que lee el tiro y cobros con efecto.",
  dificil: "Arquero rapidísimo y cobros a las esquinas.",
  imposible: "Casi siempre adivina. Remates a la escuadra.",
};

type Stage = "setup" | "toss" | "play" | "end";

/** Fila del marcador: 5 cobros y, en muerte súbita, los que vengan */
function Row({ name, kicks, total, turn }: { name: string; kicks: boolean[]; total: number; turn: boolean }) {
  const slots = Math.max(5, total);
  return (
    <div className="flex items-center gap-3">
      <span className={`w-16 truncate text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${turn ? "text-chalk" : "text-chalk-2"}`}>
        {turn && <span className="mr-1 inline-block size-1.5 -translate-y-px rounded-full bg-gold align-middle" aria-hidden />}
        {name}
      </span>
      <div className="flex gap-1.5">
        {Array.from({ length: slots }).map((_, i) => {
          const k = kicks[i];
          return (
            <span
              key={i}
              className={`flex size-6 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-[background-color,border-color,transform] duration-300 sm:size-7 ${
                k === undefined ? (i >= 5 ? "border-dashed border-chalk/30" : "border-chalk/35") : k ? "scale-105 border-gold bg-gold text-night" : "border-burgundy-2 bg-burgundy-2 text-chalk"
              }`}
            >
              {k === undefined ? "" : k ? "●" : "✕"}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function Shootout() {
  const session = useGameSession("tanda");
  const [stage, setStage] = useState<Stage>("setup");
  const [level, setLevel] = useState<Level>("medio");
  const [first, setFirst] = useState<Side>("jugador");
  const [kicks, setKicks] = useState<Kicks>({ jugador: [], cpu: [] });
  const kicksRef = useRef(kicks);
  // pausa entre cobros: se anuncia de quién es el turno antes de soltar el control
  const [between, setBetween] = useState(false);
  const [modal, setModal] = useState(false);
  const status = shootout(kicks, first);
  const playing = stage === "play" && !between && !status.winner;
  const turn = status.next;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  async function begin(l: Level) {
    setLevel(l);
    kicksRef.current = { jugador: [], cpu: [] };
    setKicks(kicksRef.current);
    setFirst(coinToss());
    setModal(false);
    setStage("toss");
    await session.start();
  }

  // después del sorteo, a jugar
  useEffect(() => {
    if (stage !== "toss") return;
    timer.current = setTimeout(() => {
      setStage("play");
      setBetween(true);
      sfx.whistle();
      timer.current = setTimeout(() => setBetween(false), 1100);
    }, 2300);
  }, [stage]);

  const record = useCallback(
    (side: Side, goal: boolean) => {
      const prev = kicksRef.current;
      const next = { ...prev, [side]: [...prev[side], goal] };
      kicksRef.current = next;
      setKicks(next);
      const st = shootout(next, first);
      if (st.winner) {
        // fin de la tanda: pitazo, puntos al servidor y resultado
        sfx.whistle(3);
        const pts = shootoutPoints(st.winner, level);
        timer.current = setTimeout(async () => {
          setStage("end");
          await session.finish(pts);
          setModal(true);
        }, 900);
      } else {
        setBetween(true);
        timer.current = setTimeout(() => setBetween(false), 1100);
      }
    },
    [first, level, session],
  );

  const onKick = useCallback((goal: boolean) => record("jugador", goal), [record]);
  const onSave = useCallback((saved: boolean) => record("cpu", !saved), [record]);

  const total = Math.max(kicks.jugador.length, kicks.cpu.length);
  const points = shootoutPoints(status.winner, level);
  const kicking = turn === "jugador" || (turn === null && stage !== "play");

  return (
    <div className="relative h-svh select-none overflow-hidden bg-night">
      {/* escenas: patear y atajar; la del turno se ve y corre, la otra queda congelada detrás */}
      <div className={`absolute inset-0 transition-[opacity,visibility] duration-300 motion-reduce:transition-none ${kicking ? "visible opacity-100" : "invisible opacity-0"}`} aria-hidden={!kicking}>
        <Penalties match={{ active: playing && turn === "jugador", level, onResult: onKick }} />
      </div>
      <div className={`absolute inset-0 transition-[opacity,visibility] duration-300 motion-reduce:transition-none ${!kicking ? "visible opacity-100" : "invisible opacity-0"}`} aria-hidden={kicking}>
        <Keeper match={{ active: playing && turn === "cpu", level, onResult: onSave }} />
      </div>

      {/* marcador */}
      {stage !== "setup" && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--nav-h)+12px)]">
          <div className="wrap">
            <div className="inline-flex flex-col gap-2 rounded-[20px] border border-line bg-night/75 px-4 py-3 backdrop-blur-md">
              <div className="flex items-baseline justify-between gap-6">
                <p className="eyebrow">
                  {RULES.title} · {SHOOTOUT_LEVELS[level].label}
                </p>
                <p className="display text-2xl tabular-nums" aria-live="polite">
                  {status.goals.jugador} – {status.goals.cpu}
                </p>
              </div>
              <Row name="Tú" kicks={kicks.jugador} total={total} turn={turn === "jugador"} />
              <Row name="Rival" kicks={kicks.cpu} total={total} turn={turn === "cpu"} />
              {status.suddenDeath && !status.winner && <p className="text-[11px] font-bold uppercase tracking-wider text-gold">Muerte súbita</p>}
            </div>
          </div>
        </div>
      )}

      {/* aviso de turno */}
      {stage === "play" && between && turn && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <p key={`${turn}-${total}`} className="display animate-[heroIn_380ms_var(--ease-out-quint)_both] rounded-full bg-night/70 px-8 py-3 text-center text-5xl backdrop-blur md:text-7xl">
            {turn === "jugador" ? "Te toca patear" : "Te toca atajar"}
          </p>
        </div>
      )}

      {/* sorteo */}
      {stage === "toss" && (
        <div className="absolute inset-0 flex items-center justify-center bg-night/70 p-5 backdrop-blur-sm">
          <div className="text-center">
            <p className="eyebrow">Sorteo</p>
            <div className="coin-stage mx-auto mt-6 size-28" aria-hidden>
              <div className={`coin ${first === "jugador" ? "coin-heads" : "coin-tails"}`}>
                <span className="coin-face">Tú</span>
                <span className="coin-face coin-back">CPU</span>
              </div>
            </div>
            <p className="display mt-6 animate-[heroIn_400ms_var(--ease-out-quint)_1500ms_both] text-4xl sm:text-5xl">
              {first === "jugador" ? "Empiezas pateando" : "Empiezas atajando"}
            </p>
          </div>
        </div>
      )}

      {/* elegir dificultad */}
      {stage === "setup" && (
        <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-night/75 p-5 pt-[calc(var(--nav-h)+20px)] backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-[28px] border border-line bg-night-2 p-6 sm:p-8">
            <p className="eyebrow">{RULES.title}</p>
            <h1 className="display mt-2 text-[2.4rem] leading-none sm:text-6xl">Cinco cobros por lado</h1>
            <p className="mt-3 text-chalk-2">
              Pateas y atajas por turnos, como en una tanda de verdad. Una moneda decide quién empieza. Si siguen empatados después de cinco, muerte súbita. Gana en
              medio o más y te llevas {RULES.percent}% de descuento.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2" role="list">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  role="listitem"
                  onClick={() => begin(l)}
                  className={`group rounded-[20px] border bg-night p-4 text-left transition-[transform,border-color] duration-150 ease-out active:scale-[0.97] hover:border-chalk/40 motion-reduce:active:scale-100 ${l === "imposible" ? "border-burgundy-2/70" : "border-line"}`}
                >
                  <span className="flex items-baseline justify-between">
                    <span className="display text-3xl">{SHOOTOUT_LEVELS[l].label}</span>
                    <span className="text-xs font-bold text-gold">{SHOOTOUT_LEVELS[l].points === 1 ? "1 punto" : `${SHOOTOUT_LEVELS[l].points} puntos`}</span>
                  </span>
                  <span className="mt-2 block text-sm text-chalk-2">{BLURB[l]}</span>
                  <span className="mt-3 block text-xs text-mute">Se gana {ODDS[l]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <ResultModal
        open={modal}
        title={RULES.title}
        headline={status.winner === "jugador" ? `Ganaste ${status.goals.jugador}–${status.goals.cpu}` : `Perdiste ${status.goals.jugador}–${status.goals.cpu}`}
        score={points}
        unit={RULES.unit}
        goal={RULES.goal}
        hint={status.winner === "jugador" ? (level === "facil" ? "Gana en medio o más para llevarte el cupón." : undefined) : "La tanda es así. Prueba otra vez o baja la dificultad."}
        result={session.result}
        onRetry={() => {
          setModal(false);
          setStage("setup");
        }}
      />
    </div>
  );
}
