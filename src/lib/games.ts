// Reglas de los juegos (compartidas cliente/servidor)
export const GAMES = {
  penaltis: {
    title: "Racha de penaltis",
    goal: 5, // goles SEGUIDOS
    percent: 10,
    minMsPerUnit: 1100,
    unit: "goles seguidos",
  },
  portero: {
    title: "El muro",
    goal: 15, // atajadas antes de recibir 3 goles
    percent: 12,
    minMsPerUnit: 700,
    unit: "atajadas",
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
