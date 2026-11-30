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
