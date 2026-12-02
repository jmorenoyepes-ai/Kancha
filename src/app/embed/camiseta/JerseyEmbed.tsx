"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { toApp } from "@/lib/embed";
import type { JerseyConfig } from "@/three/types";

const ProductViewer = dynamic(() => import("@/components/three/ProductViewer"), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });

const DEFAULT: JerseyConfig = { base: "#111614", secondary: "#e3b04b", accent: "#e3b04b", pattern: "stripes", collar: "v", sleeves: "short", retro: false, name: "", number: "" };

type Api = { set: (c: Partial<JerseyConfig>) => void; view: (v: "front" | "back") => void };

/**
 * La app manda el diseño con injectJavaScript: window.kancha.set({...}) y window.kancha.view("back").
 * El render es el mismo del personalizador de la web (modelo, telas, nombre y número).
 */
export default function JerseyEmbed() {
  const [cfg, setCfg] = useState<JerseyConfig>(DEFAULT);
  const [view, setView] = useState<"front" | "back">("front");

  useEffect(() => {
    const api: Api = { set: (c) => setCfg((p) => ({ ...p, ...c })), view: setView };
    (window as unknown as { kancha: Api }).kancha = api;
    toApp({ type: "ready" });
  }, []);

  const renderCfg = useMemo(() => ({ ...cfg, name: cfg.name || undefined, number: cfg.number || undefined }), [cfg]);

  return (
    <div className="fixed inset-0 bg-[radial-gradient(70%_70%_at_50%_45%,#1b3a28_0%,#07100b_75%)]">
      <ProductViewer model="jersey" config={renderCfg} flip={view === "back" ? Math.PI : 0} className="absolute inset-0" />
    </div>
  );
}
