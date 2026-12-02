"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { JerseyConfig, JerseyPattern } from "@/three/types";
import { useCart } from "@/lib/cart";
import { CUSTOM_NAME_FEE, CUSTOM_NUMBER_FEE, formatCOP } from "@/lib/format";
import { sfx } from "@/lib/sound";

const ProductViewer = dynamic(() => import("../three/ProductViewer"), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });

const PALETTE = [
  "#111614", "#f4f1ea", "#efe4cf", "#1d6b3c", "#26874c", "#7a1f2b", "#b3262e", "#e8622c",
  "#f1c232", "#e3b04b", "#1c3a6e", "#3a7bd5", "#5a3a22", "#3a3f3c", "#d7ff3a", "#0e6b6b",
];
const PATTERNS: { id: JerseyPattern; label: string }[] = [
  { id: "solid", label: "Liso" },
  { id: "stripes", label: "Rayas" },
  { id: "hoops", label: "Franjas" },
  { id: "pinstripe", label: "Líneas finas" },
  { id: "sash", label: "Banda" },
  { id: "halves", label: "Mitades" },
  { id: "chevron", label: "Chevrón" },
  { id: "fade", label: "Degradé" },
];
const PRESETS: { name: string; cfg: Partial<JerseyConfig> }[] = [
  { name: "Noche", cfg: { base: "#111614", secondary: "#3a3f3c", accent: "#d7ff3a", pattern: "fade", collar: "v", retro: false } },
  { name: "Clásico", cfg: { base: "#7a1f2b", secondary: "#efe4cf", accent: "#efe4cf", pattern: "solid", collar: "polo", retro: true } },
  { name: "Barrio", cfg: { base: "#f1c232", secondary: "#1c3a6e", accent: "#1c3a6e", pattern: "halves", collar: "round", retro: false } },
  { name: "Cancha", cfg: { base: "#1d6b3c", secondary: "#f4f1ea", accent: "#e3b04b", pattern: "stripes", collar: "v", retro: false } },
];

const DEFAULT: JerseyConfig = { base: "#111614", secondary: "#e3b04b", accent: "#e3b04b", pattern: "stripes", collar: "v", sleeves: "short", retro: false, name: "", number: "" };

function encode(c: JerseyConfig) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(c))));
}
function decode(s: string): JerseyConfig | null {
  try {
    return { ...DEFAULT, ...JSON.parse(decodeURIComponent(escape(atob(s)))) };
  } catch {
    return null;
  }
}

export default function Customizer({ product, sizes }: { product: { id: string; slug: string; name: string; price: number }; sizes: { size: string; stock: number }[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const add = useCart((s) => s.add);
  const [cfg, setCfg] = useState<JerseyConfig>(DEFAULT);
  const [view, setView] = useState<"front" | "back">("front");
  const [size, setSize] = useState<string | null>(null);
  const [sizeErr, setSizeErr] = useState(false);

  // carga el diseño desde el enlace o desde el último guardado.
  // Solo se guarda después de cargar: así el diseño por defecto nunca pisa el guardado.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const fromUrl = sp.get("d") && decode(sp.get("d")!);
    const saved = localStorage.getItem("kancha-design");
    const fromLs = saved ? decode(saved) : null;
    if (fromUrl) setCfg(fromUrl);
    else if (fromLs) setCfg(fromLs);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (hydrated) localStorage.setItem("kancha-design", encode(cfg));
  }, [cfg, hydrated]);

  const set = <K extends keyof JerseyConfig>(k: K, v: JerseyConfig[K]) => {
    setCfg((c) => ({ ...c, [k]: v }));
    sfx.tick();
  };
  const price = product.price + (cfg.name ? CUSTOM_NAME_FEE : 0) + (cfg.number ? CUSTOM_NUMBER_FEE : 0);
  // el renderer recibe nombre/número solo si existen
  const renderCfg = useMemo(() => ({ ...cfg, name: cfg.name || undefined, number: cfg.number || undefined }), [cfg]);

  function addToCart() {
    if (!size) {
      setSizeErr(true);
      return;
    }
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      model: "jersey",
      config: renderCfg,
      color: "Diseño propio",
      size,
      price,
      custom: { name: cfg.name || undefined, number: cfg.number || undefined, design: { ...cfg } },
    });
    sfx.kick();
    toast.success("Tu camiseta está en el carrito");
  }

  async function share() {
    const url = `${location.origin}/personaliza?d=${encode(cfg)}`;
    router.replace(`/personaliza?d=${encode(cfg)}`, { scroll: false });
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Enlace copiado. Compártelo con tu equipo.");
    } catch {
      toast("Copia el enlace de la barra del navegador.");
    }
  }

  return (
    <div className="pt-[var(--nav-h)]">
      <div className="grid lg:h-[calc(100svh-var(--nav-h))] lg:grid-cols-[1fr_440px]">
        <div className="relative h-[58svh] bg-[radial-gradient(70%_70%_at_50%_45%,#1b3a28_0%,#07100b_75%)] lg:h-full">
          <ProductViewer model="jersey" config={renderCfg} flip={view === "back" ? Math.PI : 0} className="absolute inset-0" />
          <div className="absolute left-1/2 top-5 flex -translate-x-1/2 rounded-full border border-line bg-night/80 p-1 backdrop-blur" role="tablist" aria-label="Vista">
            {(["front", "back"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`min-h-10 rounded-full px-5 text-sm font-semibold transition-colors duration-150 ${view === v ? "bg-chalk text-night" : "text-chalk-2 hover:text-chalk"}`}
              >
                {v === "front" ? "Frente" : "Espalda"}
              </button>
            ))}
          </div>
        </div>

        <div className="border-l border-line bg-night-2 lg:overflow-y-auto" data-lenis-prevent>
          <div className="space-y-8 p-6 md:p-8">
            <div>
              <p className="eyebrow">Personalizador</p>
              <h1 className="display mt-2 text-[2.3rem] sm:text-5xl">Diseña tu camiseta</h1>
              <p className="mt-2 text-sm text-chalk-2">La fabricamos en Medellín y te llega en 7 días hábiles.</p>
            </div>

            <Group title="Empieza con una idea">
              <div className="grid grid-cols-4 gap-2">
                {PRESETS.map((p) => (
                  <button key={p.name} onClick={() => setCfg((c) => ({ ...c, ...p.cfg }))} className="chip justify-center !px-2">
                    {p.name}
                  </button>
                ))}
              </div>
            </Group>

            <Swatches title="Color principal" value={cfg.base} onChange={(v) => set("base", v)} />
            <Swatches title="Color del patrón" value={cfg.secondary} onChange={(v) => set("secondary", v)} />
            <Swatches title="Cuello y puños" value={cfg.accent} onChange={(v) => set("accent", v)} />
            <div>
              <Swatches title="Nombre, número y escudo" value={cfg.printColor ?? ""} onChange={(v) => { set("printColor", v); setView("back"); }} />
              <button type="button" className="link mt-2 text-xs text-chalk-2" onClick={() => set("printColor", undefined)} aria-pressed={!cfg.printColor}>
                {cfg.printColor ? "Volver al color automático" : "Automático: elegimos el color más legible"}
              </button>
            </div>

            <Group title="Estilo de nombre y número">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["modern", "Moderno"],
                    ["classic", "Clásico"],
                    ["outline", "Contorno"],
                  ] as const
                ).map(([id, l]) => (
                  <button type="button" key={id} className="chip" data-on={(cfg.numberStyle ?? "modern") === id} aria-pressed={(cfg.numberStyle ?? "modern") === id} onClick={() => { set("numberStyle", id); setView("back"); }}>
                    {l}
                  </button>
                ))}
              </div>
            </Group>

            <Group title="Patrón">
              <div className="flex flex-wrap gap-2">
                {PATTERNS.map((p) => (
                  <button key={p.id} className="chip" data-on={cfg.pattern === p.id} aria-pressed={cfg.pattern === p.id} onClick={() => set("pattern", p.id)}>
                    {p.label}
                  </button>
                ))}
              </div>
            </Group>

            <div className="grid grid-cols-2 gap-6">
              <Group title="Cuello">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["v", "En V"],
                      ["round", "Redondo"],
                      ["polo", "Polo"],
                    ] as const
                  ).map(([id, l]) => (
                    <button key={id} className="chip" data-on={cfg.collar === id} aria-pressed={cfg.collar === id} onClick={() => set("collar", id)}>
                      {l}
                    </button>
                  ))}
                </div>
              </Group>
              <Group title="Mangas">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["short", "Cortas"],
                      ["long", "Largas"],
                    ] as const
                  ).map(([id, l]) => (
                    <button key={id} className="chip" data-on={(cfg.sleeves ?? "short") === id} aria-pressed={(cfg.sleeves ?? "short") === id} onClick={() => set("sleeves", id)}>
                      {l}
                    </button>
                  ))}
                </div>
              </Group>
            </div>
            <p className="-mt-3 flex items-start gap-2 rounded-xl border border-line bg-night-2/60 px-3 py-2.5 text-sm text-chalk-2">
              <span aria-hidden className="mt-0.5 text-gold">●</span>
              El tipo de cuello y el largo de las mangas no cambian en la vista 3D, pero quedan en tu pedido y la camiseta se fabrica así.
            </p>

            <label className="flex min-h-11 cursor-pointer items-center justify-between rounded-2xl border border-line px-4">
              <span>
                <span className="block font-semibold">Estilo retro</span>
                <span className="text-xs text-mute">Escudo bordado, sin publicidad, tela de algodón</span>
              </span>
              <input type="checkbox" className="size-5 accent-[#8fd64a]" checked={!!cfg.retro} onChange={(e) => set("retro", e.target.checked)} />
            </label>

            <Group title="Espalda">
              <div className="grid grid-cols-[1fr_88px] gap-3">
                <div className="field">
                  <label htmlFor="cz-name">Nombre (+{formatCOP(CUSTOM_NAME_FEE)})</label>
                  <input
                    id="cz-name"
                    className="input uppercase"
                    maxLength={12}
                    value={cfg.name}
                    onFocus={() => setView("back")}
                    onChange={(e) => setCfg((c) => ({ ...c, name: e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ .'-]/g, "").toUpperCase() }))}
                    placeholder="TU NOMBRE"
                  />
                </div>
                <div className="field">
                  <label htmlFor="cz-num">Número</label>
                  <input
                    id="cz-num"
                    className="input text-center"
                    inputMode="numeric"
                    maxLength={2}
                    value={cfg.number}
                    onFocus={() => setView("back")}
                    onChange={(e) => setCfg((c) => ({ ...c, number: e.target.value.replace(/\D/g, "") }))}
                    placeholder="10"
                  />
                </div>
              </div>
              <p className="mt-2 text-xs text-mute">Número +{formatCOP(CUSTOM_NUMBER_FEE)}</p>
            </Group>

            <Group title="Talla" aside={<Link href="/ayuda/tallas" target="_blank" className="link text-sm text-chalk-2">Guía de tallas</Link>}>
              <div className="grid grid-cols-5 gap-2">
                {sizes.map((s) => (
                  <button
                    key={s.size}
                    disabled={s.stock === 0}
                    onClick={() => {
                      setSize(s.size);
                      setSizeErr(false);
                    }}
                    aria-pressed={size === s.size}
                    className={`min-h-12 rounded-xl border text-sm font-semibold transition-colors duration-150 active:scale-[0.97] disabled:opacity-40 ${size === s.size ? "border-chalk bg-chalk text-night" : "border-line hover:border-chalk-2"}`}
                  >
                    {s.size}
                  </button>
                ))}
              </div>
              {sizeErr && <p className="field-error mt-2">Elige una talla.</p>}
            </Group>
          </div>

          <div className="sticky bottom-0 border-t border-line bg-night-2/95 p-6 backdrop-blur md:px-8">
            <div className="flex items-baseline justify-between">
              <span className="text-chalk-2">Total</span>
              <span className="display text-4xl tabular-nums">{formatCOP(price)}</span>
            </div>
            <div className="mt-4 flex gap-2">
              <button className="btn btn-gold flex-1" onClick={addToCart}>
                Agregar al carrito
              </button>
              <button className="btn btn-ghost" onClick={share}>
                Compartir
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Group({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="label">{title}</p>
        {aside}
      </div>
      {children}
    </div>
  );
}

function Swatches({ title, value, onChange }: { title: string; value: string; onChange: (v: string) => void }) {
  return (
    <Group title={title}>
      <div className="grid grid-cols-8 gap-2" role="radiogroup" aria-label={title}>
        {PALETTE.map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={value === c}
            aria-label={c}
            onClick={() => onChange(c)}
            className="aspect-square rounded-full ring-1 ring-white/15 transition-[transform,box-shadow] duration-150 hover:scale-110 aria-checked:ring-2 aria-checked:ring-gold aria-checked:ring-offset-2 aria-checked:ring-offset-night-2"
            style={{ background: c }}
          />
        ))}
      </div>
    </Group>
  );
}
