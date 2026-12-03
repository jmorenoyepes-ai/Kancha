import { describe, expect, it } from "vitest";
import { coinToss, shootout, shootoutPoints, SHOOTOUT_LEVELS, type Kicks, type Level, type Side } from "@/lib/games";

const k = (j: string, c: string): Kicks => ({ jugador: [...j].map((x) => x === "1"), cpu: [...c].map((x) => x === "1") });

describe("tanda de penales: reglas", () => {
  it("alterna los cobros empezando por quien ganó el sorteo", () => {
    expect(shootout(k("", ""), "cpu").next).toBe("cpu");
    expect(shootout(k("", "1"), "cpu").next).toBe("jugador");
    expect(shootout(k("1", "1"), "cpu").next).toBe("cpu");
  });

  it("se decide antes de los 5 si uno ya no puede alcanzar al otro", () => {
    // 3-0 después de 3 cobros cada uno: al rival solo le quedan 2
    expect(shootout(k("111", "000"), "jugador").winner).toBe("jugador");
    // 3-0 pero el rival aún tiene 3 cobros (él va segundo y lleva 2): sigue
    expect(shootout(k("111", "00"), "jugador").winner).toBeNull();
    // 0-3 con 2 cobros del jugador: le quedan 3, todavía puede empatar
    expect(shootout(k("00", "111"), "cpu").winner).toBeNull();
    // 0-3 con 3 cobros cada uno: al jugador solo le quedan 2
    expect(shootout(k("000", "111"), "cpu").winner).toBe("cpu");
  });

  it("al terminar los 5 con distinto marcador hay ganador", () => {
    expect(shootout(k("11011", "11101"), "jugador").winner).toBeNull(); // 4-4
    expect(shootout(k("11010", "11101"), "jugador").winner).toBe("cpu"); // 3-4
  });

  it("muerte súbita: solo se decide al cerrar la ronda", () => {
    const tie = "11011";
    const s = shootout(k(tie + "1", tie), "jugador");
    expect(s.suddenDeath).toBe(true);
    expect(s.winner).toBeNull();
    expect(s.next).toBe("cpu");
    expect(shootout(k(tie + "1", tie + "0"), "jugador").winner).toBe("jugador");
    expect(shootout(k(tie + "1", tie + "1"), "jugador").winner).toBeNull();
    expect(shootout(k(tie + "10", tie + "11"), "jugador").winner).toBe("cpu");
  });

  it("puntos solo al ganar, según la dificultad", () => {
    expect(shootoutPoints("cpu", "dificil")).toBe(0);
    expect(shootoutPoints("jugador", "facil")).toBe(1);
    expect(shootoutPoints("jugador", "dificil")).toBe(3);
    expect(shootoutPoints("jugador", "imposible")).toBe(5);
  });

  it("el sorteo da los dos resultados", () => {
    expect(coinToss(() => 0.1)).toBe("jugador");
    expect(coinToss(() => 0.9)).toBe("cpu");
  });
});

// Monte Carlo con un jugador promedio: confirma las probabilidades anunciadas de cada dificultad
function seeded(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
function winRate(level: Level, runs = 20000) {
  const rand = seeded(42);
  const { score, save } = SHOOTOUT_LEVELS[level].expected;
  let wins = 0;
  for (let r = 0; r < runs; r++) {
    const first = coinToss(rand);
    const kicks: Kicks = { jugador: [], cpu: [] };
    for (let st = shootout(kicks, first); !st.winner; st = shootout(kicks, first)) {
      const side = st.next as Side;
      kicks[side].push(rand() < (side === "jugador" ? score : 1 - save));
      if (kicks.jugador.length > 40) break;
    }
    if (shootout(kicks, first).winner === "jugador") wins++;
  }
  return wins / runs;
}

describe("tanda de penales: dificultades", () => {
  it("fácil ≈ 70 %, medio ≈ 50 %, difícil ≈ 20 %, imposible casi nunca", () => {
    const f = winRate("facil"), m = winRate("medio"), d = winRate("dificil"), x = winRate("imposible");
    expect(f).toBeGreaterThan(0.62);
    expect(f).toBeLessThan(0.8);
    expect(m).toBeGreaterThan(0.44);
    expect(m).toBeLessThan(0.56);
    expect(d).toBeGreaterThan(0.14);
    expect(d).toBeLessThan(0.26);
    expect(x).toBeLessThan(0.05);
    expect(x).toBeGreaterThan(0.002); // difícil de verdad, pero no imposible del todo
    console.log({ facil: f, medio: m, dificil: d, imposible: x });
  });
});
