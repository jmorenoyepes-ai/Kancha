"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useCart, cartSubtotal } from "@/lib/cart";
import { formatCOP, shippingFor } from "@/lib/format";
import { DEPARTMENTS, PSE_BANKS } from "@/data/colombia";
import { sfx } from "@/lib/sound";
import { validateCard } from "@/lib/payments";
import Summary from "./Summary";
import { IconLock } from "../icons";
import Btn from "../Btn";

type Method = "card" | "pse" | "nequi" | "cod";
type User = { email: string; name: string; phone: string; city: string } | null;

const METHODS: { id: Method; label: string; note: string }[] = [
  { id: "card", label: "Tarjeta", note: "Crédito o débito (simulada)" },
  { id: "pse", label: "PSE", note: "Débito bancario (simulado)" },
  { id: "nequi", label: "Nequi", note: "Aprobación en app (simulada)" },
  { id: "cod", label: "Contra entrega", note: "Pagas al recibir" },
];

function cardBrand(n: string) {
  if (/^4/.test(n)) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "MASTERCARD";
  if (/^3[47]/.test(n)) return "AMEX";
  if (/^3(0|6|8)/.test(n)) return "DINERS";
  return "";
}
const fmtCard = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 19);
  return /^3[47]/.test(d) ? d.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join(" ")) : d.replace(/(\d{4})(?=\d)/g, "$1 ");
};
const fmtExp = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export default function Checkout({ user }: { user: User }) {
  const router = useRouter();
  const { items, coupon, clear, setCoupon } = useCart();
  const [mounted, setMounted] = useState(false);
  const [f, setF] = useState({
    email: user?.email ?? "",
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    document: "",
    department: "",
    city: "",
    address: "",
    notes: "",
  });
  const [method, setMethod] = useState<Method>("card");
  const [card, setCard] = useState({ number: "", holder: "", exp: "", cvc: "", installments: 1 });
  const [cvcFocus, setCvcFocus] = useState(false);
  const [pse, setPse] = useState({ bank: "", personType: "natural" as "natural" | "juridica" });
  const [nequi, setNequi] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState("");
  const [stage, setStage] = useState<"idle" | "processing" | "bank" | "nequi" | "done">("idle");

  useEffect(() => setMounted(true), []);
  const subtotal = cartSubtotal(items);
  const total = subtotal - (coupon?.discount ?? 0) + shippingFor(subtotal - (coupon?.discount ?? 0));
  const cities = useMemo(() => DEPARTMENTS[f.department] ?? [], [f.department]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF((s) => ({ ...s, [k]: e.target.value, ...(k === "department" ? { city: "" } : {}) }));
    setErrors((er) => ({ ...er, [`customer.${k}`]: "" }));
  };

  if (!mounted) return <div className="min-h-svh" />;
  if (items.length === 0 && stage !== "done")
    return (
      <div className="wrap pt-[calc(var(--nav-h)+80px)] text-center">
        <h1 className="display text-[2.6rem] sm:text-6xl">No hay nada que pagar</h1>
        <p className="mt-3 text-chalk-2">Tu carrito está vacío.</p>
        <Link href="/tienda" className="btn btn-primary mt-8">
          Ir a la tienda
        </Link>
      </div>
    );

  function validateLocal() {
    const e: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(f.email)) e["customer.email"] = "Escribe un correo válido.";
    if (f.name.trim().length < 3) e["customer.name"] = "Escribe tu nombre completo.";
    if (!/^3\d{9}$/.test(f.phone)) e["customer.phone"] = "Celular de 10 dígitos que empiece por 3.";
    if (!/^\d{6,11}$/.test(f.document)) e["customer.document"] = "Cédula de 6 a 11 dígitos, sin puntos.";
    if (!f.department) e["customer.department"] = "Elige el departamento.";
    if (!f.city) e["customer.city"] = "Elige la ciudad.";
    if (f.address.trim().length < 6) e["customer.address"] = "Escribe la dirección completa.";
    if (method === "card") {
      // misma validación que la pasarela del servidor (src/lib/payments.ts)
      const ce = validateCard(card);
      if (ce.number) e.number = ce.number;
      if (ce.holder) e["payment.holder"] = ce.holder;
      if (ce.exp) e.exp = ce.exp;
      if (ce.cvc) e.cvc = ce.cvc;
    }
    if (method === "pse" && !pse.bank) e.bank = "Elige tu banco.";
    if (method === "nequi" && !/^3\d{9}$/.test(nequi)) e.phone = "Celular de Nequi de 10 dígitos.";
    setErrors(e);
    if (Object.keys(e).length) {
      const first = document.querySelector<HTMLElement>(`[data-err="${Object.keys(e)[0]}"]`);
      first?.focus();
    }
    return Object.keys(e).length === 0;
  }

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBanner("");
    if (!validateLocal()) return;

    // Simulación de los pasos externos de cada medio de pago
    if (method === "pse") {
      setStage("bank");
      await new Promise((r) => setTimeout(r, 2200));
    } else if (method === "nequi") {
      setStage("nequi");
      await new Promise((r) => setTimeout(r, 3200));
    }
    setStage("processing");

    const payment =
      method === "card"
        ? { method, number: card.number.replace(/\s/g, ""), holder: card.holder, exp: card.exp, cvc: card.cvc, installments: card.installments }
        : method === "pse"
          ? { method, ...pse }
          : method === "nequi"
            ? { method, phone: nequi }
            : { method };

    let r: Response;
    let d: { error?: string; fields?: Record<string, string>; number?: string; stickers?: string[] };
    try {
      r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({ productId: i.productId, size: i.size, qty: i.qty, custom: i.custom })),
          customer: f,
          payment,
          coupon: coupon?.code,
        }),
      });
      d = await r.json();
    } catch {
      setStage("idle");
      setBanner("Se perdió la conexión antes de confirmar el pago. Revisa tu internet e inténtalo de nuevo; no se hizo ningún cobro.");
      return;
    }
    if (!r.ok) {
      setStage("idle");
      setBanner(d.error ?? "No pudimos procesar el pago.");
      if (d.fields) setErrors(d.fields);
      if (d.fields?.coupon) setCoupon(null);
      sfx.groan();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setStage("done");
    sfx.whistle(2);
    setTimeout(() => sfx.roar(), 500);
    clear();
    router.push(`/pedido/${d.number}?nuevo=1${d.stickers?.length ? `&cromos=${d.stickers.join(",")}` : ""}`);
  }

  const brand = cardBrand(card.number.replace(/\D/g, ""));
  const err = (k: string) => errors[k] || errors[`customer.${k}`] || errors[`payment.${k}`];

  return (
    <div className="wrap pt-[calc(var(--nav-h)+40px)]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-[clamp(2.4rem,7vw,5.6rem)]">Pagar</h1>
        <p className="flex items-center gap-2 text-sm text-chalk-2">
          <IconLock size={16} className="text-gold" /> Pasarela simulada: no se hace ningún cobro real
        </p>
      </div>

      <AnimatePresence>
        {banner && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-6 rounded-2xl border border-[#e0605a]/50 bg-[#3a1414] px-5 py-4 text-[#ffd2cf]"
          >
            <strong className="block">Pago no aprobado</strong>
            {banner}
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={pay} className="mt-8 grid gap-10 lg:grid-cols-[1fr_420px]" noValidate>
        <div className="space-y-12">
          <section aria-labelledby="ship-title">
            <h2 id="ship-title" className="display text-3xl">
              1. Datos de envío
            </h2>
            {!user && (
              <p className="mt-2 text-sm text-chalk-2">
                ¿Tienes cuenta?{" "}
                <Link href="/cuenta/ingresar?volver=/checkout" className="link text-gold">
                  Ingresa
                </Link>{" "}
                para ganar 3 cromos del álbum con esta compra.
              </p>
            )}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field id="email" label="Correo" error={err("email")} className="sm:col-span-2">
                <input id="email" data-err="customer.email" type="email" autoComplete="email" className="input" value={f.email} onChange={set("email")} aria-invalid={!!err("email")} />
              </Field>
              <Field id="name" label="Nombre completo" error={err("name")}>
                <input id="name" data-err="customer.name" autoComplete="name" className="input" value={f.name} onChange={set("name")} aria-invalid={!!err("name")} />
              </Field>
              <Field id="document" label="Cédula" error={err("document")}>
                <input id="document" data-err="customer.document" inputMode="numeric" className="input" value={f.document} onChange={(e) => setF((s) => ({ ...s, document: e.target.value.replace(/\D/g, "").slice(0, 11) }))} aria-invalid={!!err("document")} />
              </Field>
              <Field id="phone" label="Celular" error={errors["customer.phone"]}>
                <input id="phone" data-err="customer.phone" type="tel" inputMode="numeric" autoComplete="tel-national" className="input" placeholder="3001234567" value={f.phone} onChange={(e) => setF((s) => ({ ...s, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))} aria-invalid={!!errors["customer.phone"]} />
              </Field>
              <Field id="department" label="Departamento" error={err("department")}>
                <select id="department" data-err="customer.department" className="input" value={f.department} onChange={set("department")} aria-invalid={!!err("department")}>
                  <option value="">Elige…</option>
                  {Object.keys(DEPARTMENTS).map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </Field>
              <Field id="city" label="Ciudad" error={err("city")}>
                <select id="city" data-err="customer.city" className="input" value={f.city} onChange={set("city")} disabled={!f.department} aria-invalid={!!err("city")}>
                  <option value="">{f.department ? "Elige…" : "Primero el departamento"}</option>
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field id="address" label="Dirección" error={err("address")} className="sm:col-span-2">
                <input id="address" data-err="customer.address" autoComplete="street-address" className="input" placeholder="Calle 10 # 43A-30, apto 502" value={f.address} onChange={set("address")} aria-invalid={!!err("address")} />
              </Field>
              <Field id="notes" label="Indicaciones para el mensajero (opcional)" className="sm:col-span-2">
                <input id="notes" className="input" placeholder="Portería, torre, horario…" value={f.notes} onChange={set("notes")} />
              </Field>
            </div>
          </section>

          <section aria-labelledby="pay-title">
            <h2 id="pay-title" className="display text-3xl">
              2. Medio de pago
            </h2>
            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-labelledby="pay-title">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={method === m.id}
                  onClick={() => {
                    setMethod(m.id);
                    setBanner("");
                  }}
                  className={`rounded-2xl border p-4 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] ${method === m.id ? "border-gold bg-gold/10" : "border-line hover:border-chalk-2"}`}
                >
                  <span className="block font-semibold">{m.label}</span>
                  <span className="block text-xs text-mute">{m.note}</span>
                </button>
              ))}
            </div>

            <div className="mt-6">
              {method === "card" && (
                <div className="grid items-start gap-8 md:grid-cols-[1fr_300px]">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="cnum" label="Número de tarjeta" error={errors.number} className="sm:col-span-2">
                      <input id="cnum" data-err="number" inputMode="numeric" autoComplete="cc-number" className="input tabular-nums tracking-wider" placeholder="4242 4242 4242 4242" value={card.number} onChange={(e) => setCard((c) => ({ ...c, number: fmtCard(e.target.value) }))} aria-invalid={!!errors.number} />
                    </Field>
                    <Field id="chold" label="Nombre en la tarjeta" error={errors["payment.holder"]} className="sm:col-span-2">
                      <input id="chold" data-err="payment.holder" autoComplete="cc-name" className="input uppercase" value={card.holder} onChange={(e) => setCard((c) => ({ ...c, holder: e.target.value.toUpperCase() }))} aria-invalid={!!errors["payment.holder"]} />
                    </Field>
                    <Field id="cexp" label="Vence (MM/AA)" error={errors.exp}>
                      <input id="cexp" data-err="exp" inputMode="numeric" autoComplete="cc-exp" className="input tabular-nums" placeholder="08/29" value={card.exp} onChange={(e) => setCard((c) => ({ ...c, exp: fmtExp(e.target.value) }))} aria-invalid={!!errors.exp} />
                    </Field>
                    <Field id="ccvc" label="CVC" error={errors.cvc}>
                      <input id="ccvc" data-err="cvc" inputMode="numeric" autoComplete="cc-csc" className="input tabular-nums" placeholder="123" value={card.cvc} onFocus={() => setCvcFocus(true)} onBlur={() => setCvcFocus(false)} onChange={(e) => setCard((c) => ({ ...c, cvc: e.target.value.replace(/\D/g, "").slice(0, 4) }))} aria-invalid={!!errors.cvc} />
                    </Field>
                    <Field id="cinst" label="Cuotas" className="sm:col-span-2">
                      <select id="cinst" className="input" value={card.installments} onChange={(e) => setCard((c) => ({ ...c, installments: +e.target.value }))}>
                        {[1, 2, 3, 6, 12, 24, 36].map((n) => (
                          <option key={n} value={n}>
                            {n === 1 ? "1 cuota (débito o crédito)" : `${n} cuotas de ${formatCOP(Math.ceil(total / n))}`}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div>
                    <CardPreview number={card.number} holder={card.holder} exp={card.exp} cvc={card.cvc} brand={brand} flipped={cvcFocus} />
                    <details className="mt-4 rounded-xl border border-line p-4 text-xs text-chalk-2">
                      <summary className="cursor-pointer font-semibold text-chalk">Tarjetas de prueba</summary>
                      <ul className="mt-2 space-y-1 tabular-nums">
                        <li>4242 4242 4242 4242 · aprobada</li>
                        <li>4000 0000 0000 0002 · fondos insuficientes</li>
                        <li>4000 0000 0000 9995 · tarjeta bloqueada</li>
                        <li>Cualquier fecha futura y CVC de 3 dígitos</li>
                      </ul>
                    </details>
                  </div>
                </div>
              )}
              {method === "pse" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="bank" label="Banco" error={errors.bank}>
                    <select id="bank" data-err="bank" className="input" value={pse.bank} onChange={(e) => setPse((p) => ({ ...p, bank: e.target.value }))} aria-invalid={!!errors.bank}>
                      <option value="">Elige tu banco…</option>
                      {PSE_BANKS.map((b) => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </Field>
                  <Field id="ptype" label="Tipo de persona">
                    <select id="ptype" className="input" value={pse.personType} onChange={(e) => setPse((p) => ({ ...p, personType: e.target.value as "natural" | "juridica" }))}>
                      <option value="natural">Natural</option>
                      <option value="juridica">Jurídica</option>
                    </select>
                  </Field>
                  <p className="text-sm text-mute sm:col-span-2">Te llevaremos a la página de tu banco para autorizar el débito. Elige “Banco de Pruebas Rechazo” para simular un rechazo.</p>
                </div>
              )}
              {method === "nequi" && (
                <div className="max-w-sm">
                  <Field id="nequi" label="Celular registrado en Nequi" error={errors.phone}>
                    <input id="nequi" data-err="phone" type="tel" inputMode="numeric" className="input" placeholder="3001234567" value={nequi} onChange={(e) => setNequi(e.target.value.replace(/\D/g, "").slice(0, 10))} aria-invalid={!!errors.phone} />
                  </Field>
                  <p className="mt-2 text-sm text-mute">Te llega una notificación para aceptar el pago. Usa 3000000000 para simular un rechazo.</p>
                </div>
              )}
              {method === "cod" && (
                <p className="max-w-lg rounded-2xl border border-line p-5 text-chalk-2">
                  Pagas en efectivo o con datáfono cuando recibas el pedido. Disponible para compras hasta {formatCOP(1000000)}. El pedido queda con pago pendiente.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="lg:sticky lg:top-[calc(var(--nav-h)+24px)] lg:self-start">
          <Summary compact>
            <Btn className="btn btn-gold mt-6 w-full" pending={stage !== "idle"} pendingLabel="Procesando el pago…">
              <IconLock size={16} /> {method === "cod" ? "Confirmar pedido" : `Pagar ${formatCOP(total)}`}
            </Btn>
            <p className="mt-3 text-center text-xs text-mute">Al pagar aceptas los términos de la tienda. Datos de pago no se guardan.</p>
          </Summary>
        </div>
      </form>

      <ProcessingOverlay stage={stage} bank={pse.bank} phone={nequi} />
    </div>
  );
}

function Field({ id, label, error, className = "", children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function CardPreview({ number, holder, exp, cvc, brand, flipped }: { number: string; holder: string; exp: string; cvc: string; brand: string; flipped: boolean }) {
  const masked = (number || "•••• •••• •••• ••••").padEnd(19, "•");
  return (
    <div className="[perspective:1000px]" aria-hidden>
      <div
        className="relative aspect-[1.586] w-full transition-transform duration-500 [transform-style:preserve-3d]"
        style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", transitionTimingFunction: "cubic-bezier(0.77,0,0.175,1)" }}
      >
        <div className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#1d6b3c_0%,#0c1912_60%,#7a1f2b_130%)] p-5 shadow-2xl [backface-visibility:hidden]">
          <div className="flex items-start justify-between">
            <span className="h-8 w-11 rounded-md bg-[linear-gradient(135deg,#e3b04b,#a07a2a)]" />
            <span className="display text-xl italic">{brand}</span>
          </div>
          <p className="font-mono text-lg tracking-[0.12em] tabular-nums">{masked}</p>
          <div className="flex justify-between text-xs uppercase">
            <span className="max-w-[70%] truncate">{holder || "Nombre del titular"}</span>
            <span className="tabular-nums">{exp || "MM/AA"}</span>
          </div>
        </div>
        <div className="absolute inset-0 overflow-hidden rounded-2xl bg-[#0c1912] shadow-2xl [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <div className="mt-6 h-10 bg-black" />
          <div className="mx-5 mt-5 flex h-9 items-center justify-end rounded bg-chalk px-3 font-mono text-night">{cvc || "•••"}</div>
        </div>
      </div>
    </div>
  );
}

function ProcessingOverlay({ stage, bank, phone }: { stage: string; bank: string; phone: string }) {
  const show = stage === "processing" || stage === "bank" || stage === "nequi" || stage === "done";
  const text =
    stage === "bank"
      ? { t: `Conectando con ${bank}`, b: "Autoriza el débito en la página de tu banco." }
      : stage === "nequi"
        ? { t: "Revisa tu celular", b: `Enviamos una notificación de Nequi al ${phone.slice(0, 3)} ••• ${phone.slice(-4)}. Acepta el pago en la app.` }
        : stage === "done"
          ? { t: "¡Pago aprobado!", b: "Preparando tu confirmación…" }
          : { t: "Procesando el pago", b: "No cierres esta ventana." };
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-night/90 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="status"
          aria-live="assertive"
        >
          <div className="max-w-sm px-6 text-center">
            <div className="mx-auto size-20">
              <svg viewBox="0 0 64 64" className={stage === "done" ? "" : "animate-[spin_1.1s_linear_infinite]"}>
                <circle cx="32" cy="32" r="28" fill="#f2e8d5" />
                <path d="M32 18l9 6.5-3.4 10.6H26.4L23 24.5z" fill="#151515" />
                <path d="M32 4v14M41 24.5l13.5-4.5M37.6 35.1l8.4 11.4M26.4 35.1 18 46.5M23 24.5 9.5 20" stroke="#151515" strokeWidth="2" />
              </svg>
            </div>
            <motion.p key={text.t} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="display mt-6 text-4xl">
              {text.t}
            </motion.p>
            <p className="mt-2 text-chalk-2">{text.b}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
