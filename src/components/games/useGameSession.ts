"use client";
import { useCallback, useRef, useState } from "react";
import type { GameId } from "@/lib/games";

export type FinishResult = { coupon?: { code: string; percent: number }; sticker?: string; reason?: string; error?: string };

/** Token firmado por el servidor al empezar; la puntuación se valida contra el tiempo jugado */
export function useGameSession(game: GameId) {
  const token = useRef<string | null>(null);
  const [result, setResult] = useState<FinishResult | null>(null);
  const [sending, setSending] = useState(false);

  const start = useCallback(async () => {
    setResult(null);
    try {
      const r = await fetch("/api/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "start", game }) });
      token.current = (await r.json()).token;
    } catch {
      token.current = null;
    }
  }, [game]);

  const finish = useCallback(async (score: number, alias?: string) => {
    if (!token.current) return null;
    setSending(true);
    const t = token.current;
    token.current = null;
    const r = await fetch("/api/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "finish", token: t, score, alias }) });
    const d = await r.json();
    setSending(false);
    const res: FinishResult = r.ok ? d : { error: d.error };
    setResult(res);
    return res;
  }, []);

  return { start, finish, result, sending, setResult };
}
