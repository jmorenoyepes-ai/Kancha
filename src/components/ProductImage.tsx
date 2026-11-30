"use client";
import { useEffect, useRef, useState } from "react";
import { snapshot } from "@/three/snapshot";

/** Imagen de producto renderizada en 3D (se genera una vez y se cachea) */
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
  const [src, setSrc] = useState("");
  const [visible, setVisible] = useState(eager);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (eager || !ref.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [eager]);

  const key = JSON.stringify(config) + JSON.stringify(rotation ?? null);
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    snapshot(model, config, { rotation }).then((s) => alive && setSrc(s));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, model, key]);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      {!src && <div className="skeleton absolute inset-0" aria-hidden />}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          className="absolute inset-0 h-full w-full object-contain transition-[opacity,transform] duration-500 ease-out"
          style={{ animation: "none" }}
          draggable={false}
        />
      )}
    </div>
  );
}
