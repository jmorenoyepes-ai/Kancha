"use client";
import { useEffect, useState } from "react";
import { snapshot } from "@/three/snapshot";
import { renderKey } from "@/three/renderKey";

type Job = { id: string; model: string; config: Record<string, unknown> };

export default function RenderAll({ jobs }: { jobs: Job[] }) {
  const [log, setLog] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  const [status, setStatus] = useState<"running" | "done">("running");

  useEffect(() => {
    let alive = true;
    (async () => {
      const seen = new Set<string>();
      for (const j of jobs) {
        if (!alive) return;
        const key = renderKey(j.model, j.config);
        if (seen.has(key)) {
          setDone((d) => d + 1);
          continue;
        }
        seen.add(key);
        try {
          const url = await snapshot(j.model, j.config);
          const blob = await (await fetch(url)).blob();
          const r = await fetch(`/api/dev/render?key=${key}`, { method: "POST", body: blob });
          setLog((l) => [...l, `${r.ok ? "✔" : "✖"} ${j.id} → ${key}.webp (${Math.round(blob.size / 1024)} KB)`]);
        } catch (e) {
          setLog((l) => [...l, `✖ ${j.id}: ${String(e)}`]);
        }
        setDone((d) => d + 1);
      }
      setStatus("done");
    })();
    return () => {
      alive = false;
    };
  }, [jobs]);

  return (
    <div className="wrap pt-28" data-render-status={status}>
      <h1 className="display text-5xl">Pre-render del catálogo</h1>
      <p className="mt-2 text-chalk-2">
        {done} / {jobs.length} {status === "done" ? "· LISTO" : "· generando…"}
      </p>
      <pre className="mt-6 whitespace-pre-wrap text-xs text-chalk-2">{log.join("\n")}</pre>
    </div>
  );
}
