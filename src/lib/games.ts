// Reglas de los juegos (compartidas cliente/servidor)
export const GAMES = {
  penaltis: {
    title: "Racha de penaltis",
    goal: 5, // goles SEGUIDOS
    percent: 10,
    minMsPerUnit: 1100,
    unit: "goles seguidos",
    prefix: "GOL",
  },
  portero: {
    title: "El muro",
    goal: 15, // atajadas antes de recibir 3 goles
    percent: 12,
    minMsPerUnit: 700,
    unit: "atajadas",
    prefix: "MURO",
  },
  tanda: {
    title: "Tanda de penales",
    goal: 2, // puntos: ganar en medio (2), difícil (3) o imposible (5)
    percent: 8,
    // la tanda más corta posible (3-0) son 6 cobros de unos 4 s: nadie gana un punto en menos de 5 s
    minMsPerUnit: 5000,
    max: 5,
    unit: "puntos",
    prefix: "TANDA",
  },
} as const;

export type GameId = keyof typeof GAMES;

/**
 * Dificultad del arquero en "Racha de penaltis" según la racha actual y la potencia del tiro (0..1).
 * Calibrada por simulación (Monte Carlo): con tiros perfectos a la esquina se gana ~1 de cada 18 rachas.
 * La comparten la web y la app móvil.
 */
export function penaltyKeeper(streak: number, power: number) {
  return {
    /** dispersión del tiro: más potencia = menos control */
    spread: 0.18 + power * 0.25 + streak * 0.01,
    /** probabilidad de que el arquero "lea" el tiro; si no, adivina según tu historial */
    read: Math.min(0.3 + streak * 0.05 + (1 - power) * 0.2, 0.6),
    speed: 6.4 + streak * 0.3,
    delay: Math.max(0.14, 0.22 - streak * 0.02),
    reach: 0.78 + Math.min(streak, 6) * 0.02,
  };
}

// ───────────────────────── Tanda de penales ─────────────────────────

export type Side = "jugador" | "cpu";
export type Level = "facil" | "medio" | "dificil" | "imposible";

/**
 * Dificultades de la tanda. Las probabilidades "esperadas" son las de un jugador promedio
 * (apunta a las esquinas con potencia media y mueve los guantes a tiempo la mitad de las veces);
 * con ellas, las reglas reales dan: fácil ≈ 70 %, medio ≈ 50 %, difícil ≈ 20 % e imposible ≈ 2 % de tandas ganadas.
 */
export const SHOOTOUT_LEVELS = {
  facil: {
    label: "Fácil",
    points: 1,
    /** arquero rival cuando pateas tú */
    keeper: { read: 0.12, reach: 0.68, speed: 5.6, delay: 0.26 },
    /** cobrador rival cuando atajas tú: tiempo de vuelo (s), efecto, probabilidad de errarla */
    kicker: { T: 0.95, curve: 0.35, miss: 0.16, corner: 0.45 },
    expected: { score: 0.78, save: 0.36 },
  },
  medio: {
    label: "Medio",
    points: 2,
    keeper: { read: 0.28, reach: 0.78, speed: 6.6, delay: 0.2 },
    kicker: { T: 0.74, curve: 0.8, miss: 0.09, corner: 0.65 },
    expected: { score: 0.72, save: 0.28 },
  },
  dificil: {
    label: "Difícil",
    points: 3,
    keeper: { read: 0.48, reach: 0.92, speed: 8.1, delay: 0.13 },
    kicker: { T: 0.52, curve: 1.45, miss: 0.03, corner: 0.9 },
    expected: { score: 0.63, save: 0.17 },
  },
  imposible: {
    label: "Imposible",
    points: 5,
    // el arquero casi siempre adivina y llega a todo; los remates van rapidísimos a las esquinas
    keeper: { read: 0.78, reach: 1.05, speed: 10.5, delay: 0.07 },
    kicker: { T: 0.42, curve: 1.9, miss: 0.01, corner: 1 },
    expected: { score: 0.44, save: 0.08 },
  },
} as const;

/** Cobros de cada lado: true = gol */
export type Kicks = Record<Side, boolean[]>;

export type ShootoutStatus = {
  goals: Record<Side, number>;
  /** quién cobra ahora (null si ya terminó) */
  next: Side | null;
  /** número de ronda (1..5 y luego muerte súbita) */
  round: number;
  suddenDeath: boolean;
  winner: Side | null;
};

const other = (s: Side): Side => (s === "jugador" ? "cpu" : "jugador");

/**
 * Reglas reales de una tanda (IFAB): 5 cobros alternados por equipo; se decide antes si uno ya no
 * puede alcanzar al otro; si siguen empatados, muerte súbita por rondas completas.
 */
export function shootout(kicks: Kicks, first: Side): ShootoutStatus {
  const second = other(first);
  const goals = { jugador: kicks.jugador.filter(Boolean).length, cpu: kicks.cpu.filter(Boolean).length };
  const n = { jugador: kicks.jugador.length, cpu: kicks.cpu.length };
  const round = Math.min(n[first], n[second]) + 1;
  let winner: Side | null = null;
  if (n[first] <= 5 && n[second] <= 5) {
    // en las 5 primeras: gana quien ya no puede ser alcanzado con los cobros que le quedan al otro
    for (const s of [first, second] as Side[]) {
      const o = other(s);
      if (goals[s] > goals[o] + (5 - n[o])) winner = s;
    }
  } else if (n[first] === n[second] && goals.jugador !== goals.cpu) {
    // muerte súbita: solo se decide al cerrar la ronda
    winner = goals.jugador > goals.cpu ? "jugador" : "cpu";
  }
  // al cerrar la quinta ronda con distinto marcador también hay ganador
  if (!winner && n[first] === 5 && n[second] === 5 && goals.jugador !== goals.cpu) winner = goals.jugador > goals.cpu ? "jugador" : "cpu";
  const next = winner ? null : n[first] > n[second] ? second : first;
  return { goals, next, round, suddenDeath: round > 5, winner };
}

/** Sorteo de quién empieza pateando (como la moneda del árbitro) */
export const coinToss = (rand = Math.random): Side => (rand() < 0.5 ? "jugador" : "cpu");

/** Puntos de la partida: 0 si pierdes; si ganas, los de la dificultad */
export const shootoutPoints = (winner: Side | null, level: Level) => (winner === "jugador" ? SHOOTOUT_LEVELS[level].points : 0);
