"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { snapshot } from "@/three/snapshot";
import { renderKey, renderUrl } from "@/three/renderKey";

/**
 * Imagen de producto en tres capas:
 * 1. archivo pre-renderizado (/renders/<clave>.webp) → instantáneo en cualquier dispositivo
 * 2. si no existe, render 3D en el navegador (se guarda en IndexedDB)
 * 3. si el 3D falla, silueta del producto con su color: nunca queda un hueco vacío
 */
export default function ProductImage({
  model,
  config,
  alt,
  className = "",
  rotation,
  eager = false,
}: {
  model: string;
  config: Record<string, unknown>;
  alt: string;
  className?: string;
  rotation?: [number, number, number];
  eager?: boolean;
}) {
  const key = useMemo(() => renderKey(model, config, rotation), [model, config, rotation]);
  const [stage, setStage] = useState<"static" | "live" | "fallback">("static");
  const [liveSrc, setLiveSrc] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [visible, setVisible] = useState(eager);
  const ref = useRef<HTMLDivElement>(null);

  // al cambiar el producto (no al montar), volver a intentar con la imagen estática
  const prevKey = useRef(key);
  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    setStage("static");
    setLiveSrc("");
    setLoaded(false);
  }, [key]);

  useEffect(() => {
    if (eager || !ref.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [eager]);

  // capa 2: render en vivo, con tiempo límite para no dejar la tarjeta en blanco
  useEffect(() => {
    if (stage !== "live" || !visible) return;
    let alive = true;
    const timeout = setTimeout(() => alive && !liveSrc && setStage("fallback"), 12000);
    snapshot(model, config, { rotation })
      .then((s) => {
        if (!alive) return;
        if (s) setLiveSrc(s);
        else setStage("fallback");
      })
      .catch(() => alive && setStage("fallback"));
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, visible, key]);

  const src = stage === "static" ? renderUrl(key) : stage === "live" ? liveSrc : "";
  const color = String(config.base ?? config.upper ?? config.primary ?? config.back ?? config.body ?? "#2a3a31");

  return (
    <div ref={ref} className={/\b(absolute|fixed)\b/.test(className) ? `overflow-hidden ${className}` : `relative overflow-hidden ${className}`}>
      {!loaded && stage !== "fallback" && <div className="skeleton absolute inset-0" aria-hidden />}
      {stage === "fallback" && <Silhouette model={model} color={color} label={alt} />}
      {src && visible && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          // si la imagen ya venía en caché, terminó de cargar antes de que React escuchara onLoad
          ref={(img) => {
            if (img?.complete && img.naturalWidth > 0) setLoaded(true);
          }}
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            setStage((s) => (s === "static" ? "live" : "fallback"));
          }}
          className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

/** Silueta simple por tipo de producto (último recurso) */
function Silhouette({ model, color, label }: { model: string; color: string; label: string }) {
  const paths: Record<string, string> = {
    jersey: "M30 14 L42 10 Q50 16 58 10 L70 14 L86 30 L76 42 L70 38 L70 88 L30 88 L30 38 L24 42 L14 30 Z",
    shorts: "M24 22 L76 22 L82 78 L56 80 L50 52 L44 80 L18 78 Z",
    boot: "M10 62 Q12 40 30 38 L46 34 Q56 32 66 44 L88 54 Q94 58 90 66 L12 70 Z",
    sneaker: "M10 62 Q12 40 30 38 L46 34 Q56 32 66 44 L88 54 Q94 58 90 66 L12 70 Z",
    glove: "M30 88 L30 50 L26 26 Q30 20 34 26 L38 44 L40 18 Q45 12 48 18 L50 42 L54 16 Q59 10 62 16 L62 42 L66 22 Q71 18 73 24 L72 56 L70 88 Z",
    sock: "M36 10 L58 10 L58 62 L80 70 Q88 76 80 84 L40 84 Q30 82 32 70 Z",
    bag: "M14 40 Q14 30 26 30 L74 30 Q86 30 86 40 L86 74 L14 74 Z",
    bottle: "M42 10 L58 10 L58 22 Q66 26 66 36 L66 88 L34 88 L34 36 Q34 26 42 22 Z",
    shinguard: "M28 12 L72 12 Q76 40 66 86 L34 86 Q24 40 28 12 Z",
  };
  return (
    <div className="absolute inset-0 flex items-center justify-center" role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="h-3/4 w-3/4 drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]" aria-hidden>
        {model === "ball" ? (
          <circle cx="50" cy="50" r="36" fill={color} stroke="#0c1912" strokeWidth="2" />
        ) : (
          <path d={paths[model] ?? paths.jersey} fill={color} stroke="rgba(0,0,0,0.35)" strokeWidth="1.5" strokeLinejoin="round" />
        )}
      </svg>
    </div>
  );
}
