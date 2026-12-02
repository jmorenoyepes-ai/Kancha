"use client";
import Link from "next/link";
import { postJSON } from "@/lib/request";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { CUSTOM_NAME_FEE, CUSTOM_NUMBER_FEE, formatCOP, FREE_SHIPPING_FROM } from "@/lib/format";
import { sfx } from "@/lib/sound";
import { IconCheck, IconHeart, IconReturn, IconShield, IconTruck } from "../icons";

const ProductViewer = dynamic(() => import("../three/ProductViewer"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full rounded-[32px]" />,
});

type Product = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  line: string;
  price: number;
  compareAt: number | null;
  model: string;
  config: Record<string, unknown>;
  colorName: string;
  features: string[];
  isNew: boolean;
};

function deliveryWindow() {
  const add = (d: Date, n: number) => {
    const r = new Date(d);
    while (n > 0) {
      r.setDate(r.getDate() + 1);
      if (r.getDay() !== 0) n--;
    }
    return r;
  };
  const f = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });
  const now = new Date();
  return `${f.format(add(now, 2))} y el ${f.format(add(now, 5))}`;
}

export default function ProductBuy({
  product,
  variants,
  siblings,
  favorite,
  logged,
  rating,
}: {
  product: Product;
  variants: { id: string; size: string; stock: number }[];
  siblings: { slug: string; colorName: string; colorHex: string }[];
  favorite: boolean;
  logged: boolean;
  rating: { avg: number; count: number };
}) {
  const add = useCart((s) => s.add);
  const [size, setSize] = useState<string | null>(variants.length === 1 && variants[0].stock > 0 ? variants[0].size : null);
  const [sizeError, setSizeError] = useState(false);
  const [fav, setFav] = useState(favorite);
  const [added, setAdded] = useState(false);
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const isJersey = product.model === "jersey";
  const selected = variants.find((v) => v.size === size);
  const extra = isJersey ? (name ? CUSTOM_NAME_FEE : 0) + (number ? CUSTOM_NUMBER_FEE : 0) : 0;
  const unit = product.price + extra;

  // la camiseta 3D muestra el nombre y número en vivo
  const config = useMemo(
    () => (isJersey && (name || number) ? { ...product.config, name: name || undefined, number: number || undefined } : product.config),
    [isJersey, name, number, product.config],
  );
  const flip = isJersey && (name || number) ? Math.PI : 0;

  function addToCart() {
    if (!selected) {
      setSizeError(true);
      return;
    }
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      model: product.model,
      config,
      color: product.colorName,
      size: selected.size,
      price: unit,
      custom: isJersey && (name || number) ? { name: name || undefined, number: number || undefined } : undefined,
    });
    sfx.kick();
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  }

  async function toggleFav() {
    if (!logged) {
      toast("Ingresa a tu cuenta para guardar favoritos.", { action: { label: "Ingresar", onClick: () => (location.href = "/cuenta/ingresar") } });
      return;
    }
    setFav((v) => !v);
    const r = await postJSON("/api/favorites", { productId: product.id });
    if (!r.ok) {
      setFav((v) => !v);
      toast.error(r.data.error ?? "No se pudo guardar el favorito.");
    } else toast.success(r.data.saved ? "Guardado en favoritos" : "Quitado de favoritos");
  }

  const off = product.compareAt ? Math.round((1 - product.price / product.compareAt) * 100) : 0;

  return (
    <section className="wrap grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div className="lg:sticky lg:top-[calc(var(--nav-h)+16px)] lg:self-start">
        <div className="relative aspect-square overflow-hidden rounded-[32px] bg-[radial-gradient(70%_65%_at_50%_42%,#1b3a28_0%,#0c1912_75%)]">
          <ProductViewer model={product.model} config={config} flip={flip} className="absolute inset-0" />
          {product.isNew && <span className="absolute left-5 top-5 rounded-full bg-chalk px-3 py-1 text-xs font-bold uppercase text-night">Nuevo</span>}
        </div>
      </div>

      <div className="pb-10">
        <p className="eyebrow">Línea {product.line}</p>
        <h1 className="display mt-3 text-[clamp(2.3rem,5vw,4.4rem)]">{product.name}</h1>
        <p className="mt-2 text-chalk-2">
          {product.subtitle} · {product.colorName}
        </p>
        {rating.count > 0 && (
          <a href="#opiniones" className="mt-2 inline-flex items-center gap-2 text-sm text-chalk-2 hover:text-chalk">
            <Stars value={rating.avg} /> {rating.avg.toFixed(1)} ({rating.count})
          </a>
        )}
        <div className="mt-6 flex items-baseline gap-3">
          <span className="display text-5xl tabular-nums">{formatCOP(unit)}</span>
          {product.compareAt && (
            <>
              <span className="text-lg text-mute line-through">{formatCOP(product.compareAt)}</span>
              <span className="rounded-full bg-burgundy-2 px-2.5 py-1 text-xs font-bold">-{off}%</span>
            </>
          )}
        </div>
        <p className="mt-1 text-sm text-mute">Hasta 12 cuotas con tarjeta de crédito. IVA incluido.</p>

        {siblings.length > 1 && (
          <div className="mt-8">
            <p className="label">
              Color: <span className="text-chalk">{product.colorName}</span>
            </p>
            <div className="mt-3 flex gap-2">
              {siblings.map((s) => (
                <Link
                  key={s.slug}
                  href={`/producto/${s.slug}`}
                  scroll={false}
                  aria-label={s.colorName}
                  aria-current={s.slug === product.slug ? "true" : undefined}
                  className="flex size-11 items-center justify-center rounded-full ring-1 ring-line transition-[box-shadow,transform] duration-150 hover:scale-105 aria-[current=true]:ring-2 aria-[current=true]:ring-gold"
                >
                  <span className="size-8 rounded-full ring-1 ring-white/15" style={{ background: s.colorHex }} />
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8">
          <div className="flex items-center justify-between">
            <p className="label" id="size-label">
              Talla
            </p>
            <Link href="/ayuda/tallas" className="link text-sm text-chalk-2">
              Guía de tallas
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5" role="radiogroup" aria-labelledby="size-label">
            {variants.map((v) => {
              const out = v.stock === 0;
              const on = size === v.size;
              return (
                <button
                  key={v.id}
                  role="radio"
                  aria-checked={on}
                  disabled={out}
                  onClick={() => {
                    setSize(v.size);
                    setSizeError(false);
                    sfx.tick();
                  }}
                  className={`relative min-h-12 rounded-xl border text-sm font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                    on ? "border-chalk bg-chalk text-night" : "border-line hover:border-chalk-2"
                  } ${out ? "cursor-not-allowed text-mute line-through opacity-50" : ""}`}
                >
                  {v.size}
                  {!out && v.stock <= 3 && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-gold" aria-hidden />}
                </button>
              );
            })}
          </div>
          <div className="mt-2 min-h-5 text-sm">
            {sizeError ? (
              <p className="field-error">Elige una talla para continuar.</p>
            ) : selected && selected.stock <= 3 ? (
              <p className="text-gold">Quedan {selected.stock} en talla {selected.size}.</p>
            ) : null}
          </div>
        </div>

        {isJersey && (
          <div className="mt-6 rounded-2xl border border-line p-5">
            <p className="font-semibold">Personaliza la espalda</p>
            <p className="text-sm text-mute">
              Nombre +{formatCOP(CUSTOM_NAME_FEE)} · Número +{formatCOP(CUSTOM_NUMBER_FEE)}
            </p>
            <div className="mt-4 grid grid-cols-[1fr_96px] gap-3">
              <div className="field">
                <label htmlFor="pn">Nombre</label>
                <input
                  id="pn"
                  className="input uppercase"
                  maxLength={12}
                  value={name}
                  onChange={(e) => setName(e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ .'-]/g, "").toUpperCase())}
                  placeholder="RINCÓN"
                />
              </div>
              <div className="field">
                <label htmlFor="pnum">Número</label>
                <input id="pnum" className="input text-center" inputMode="numeric" maxLength={2} value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ""))} placeholder="10" />
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-3">
          <button onClick={addToCart} className="btn btn-gold flex-1 overflow-hidden" disabled={variants.every((v) => v.stock === 0)}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={added ? "ok" : "add"}
                initial={{ opacity: 0, y: 12, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -12, filter: "blur(4px)" }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="flex items-center gap-2"
              >
                {variants.every((v) => v.stock === 0) ? (
                  "Agotado"
                ) : added ? (
                  <>
                    <IconCheck size={18} /> Agregado
                  </>
                ) : (
                  "Agregar al carrito"
                )}
              </motion.span>
            </AnimatePresence>
          </button>
          <button onClick={toggleFav} className="btn btn-ghost !px-0 size-12" aria-pressed={fav} aria-label={fav ? "Quitar de favoritos" : "Guardar en favoritos"}>
            <IconHeart filled={fav} className={fav ? "text-burgundy-2" : ""} />
          </button>
        </div>

        <ul className="mt-8 space-y-3 rounded-2xl bg-night-2 p-5 text-sm">
          <li className="flex gap-3">
            <IconTruck size={20} className="shrink-0 text-gold" />
            <span>
              Llega entre el <strong>{deliveryWindow()}</strong>. {unit >= FREE_SHIPPING_FROM ? "Envío gratis." : `Envío gratis desde ${formatCOP(FREE_SHIPPING_FROM)}.`}
            </span>
          </li>
          <li className="flex gap-3">
            <IconReturn size={20} className="shrink-0 text-gold" />
            <span>30 días para cambios. Las prendas personalizadas solo se cambian por defecto de fábrica.</span>
          </li>
          <li className="flex gap-3">
            <IconShield size={20} className="shrink-0 text-gold" />
            <span>Garantía de 6 meses por defectos de fabricación.</span>
          </li>
        </ul>

        <div className="mt-10">
          <h2 className="display text-3xl">Detalles</h2>
          <p className="mt-3 leading-relaxed text-chalk-2">{product.description}</p>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {product.features.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm">
                <IconCheck size={16} className="mt-0.5 shrink-0 text-pitch-2" /> {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
          <path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" fill={i <= Math.round(value) ? "#8fd64a" : "#22362a"} />
        </svg>
      ))}
    </span>
  );
}
