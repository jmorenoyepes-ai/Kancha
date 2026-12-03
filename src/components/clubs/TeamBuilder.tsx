"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { postJSON } from "@/lib/request";
import { toast } from "sonner";
import type { JerseyConfig, JerseyPattern } from "@/three/types";
import { formatCOP } from "@/lib/format";
import { SHORTS_ADD, SOCKS_ADD, TEAM_TIERS, teamPrice } from "@/lib/team";
import { IconPlus, IconTrash } from "../icons";
import Btn from "../Btn";

const ProductViewer = dynamic(() => import("../three/ProductViewer"), { ssr: false, loading: () => <div className="skeleton h-full w-full" /> });

const KITS: { name: string; cfg: Partial<JerseyConfig> }[] = [
  { name: "Verde cancha", cfg: { base: "#1d6b3c", secondary: "#f4f1ea", accent: "#f4f1ea", pattern: "stripes" } },
  { name: "Burdeos", cfg: { base: "#7a1f2b", secondary: "#efe4cf", accent: "#efe4cf", pattern: "solid" } },
  { name: "Amarillo", cfg: { base: "#f1c232", secondary: "#1c3a6e", accent: "#1c3a6e", pattern: "halves" } },
  { name: "Azul", cfg: { base: "#1c3a6e", secondary: "#e3b04b", accent: "#e3b04b", pattern: "chevron" } },
  { name: "Negro", cfg: { base: "#111614", secondary: "#2a3a31", accent: "#d7ff3a", pattern: "fade" } },
  { name: "Blanco", cfg: { base: "#f4f1ea", secondary: "#b3262e", accent: "#b3262e", pattern: "sash" } },
];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;
const PRINT_COLORS = ["#f4f1ea", "#111614", "#8fd64a", "#e3b04b", "#b3262e", "#1c3a6e", "#f1c232", "#e8622c"];
type Player = { name: string; number: string; size: (typeof SIZES)[number] };

const seed = (): Player[] =>
  Array.from({ length: 8 }, (_, i) => ({ name: "", number: String(i === 0 ? 1 : i + 1), size: "M" as const }));

export default function TeamBuilder({ user }: { user: { name: string; email: string; phone: string } | null }) {
  const [kit, setKit] = useState(0);
  const [pattern, setPattern] = useState<JerseyPattern | null>(null);
  const [printColor, setPrintColor] = useState<string | null>(null);
  const [collar, setCollar] = useState<JerseyConfig["collar"]>("v");
  const [sleeves, setSleeves] = useState<NonNullable<JerseyConfig["sleeves"]>>("short");
  const [numberStyle, setNumberStyle] = useState<NonNullable<JerseyConfig["numberStyle"]>>("modern");
  const [team, setTeam] = useState("");
  const [players, setPlayers] = useState<Player[]>(seed);
  const [shorts, setShorts] = useState(true);
  const [socks, setSocks] = useState(false);
  const [contact, setContact] = useState({ contactName: user?.name ?? "", email: user?.email ?? "", phone: user?.phone ?? "", city: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ number: string; total: number } | null>(null);
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState(0);

  const cfg: JerseyConfig = useMemo(() => {
    const p = players[preview] ?? players[0];
    return {
      ...(KITS[kit].cfg as JerseyConfig),
      collar,
      sleeves,
      numberStyle,
      ...(printColor ? { printColor } : {}),
      ...(pattern ? { pattern } : {}),
      name: p?.name || undefined,
      number: p?.number || undefined,
    };
  }, [kit, pattern, players, preview, printColor, collar, sleeves, numberStyle]);

  const { tier, unit, total } = teamPrice(players.length, shorts, socks);
  const next = TEAM_TIERS.find((t) => t.min > players.length);

  const upd = (i: number, patch: Partial<Player>) => setPlayers((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  function pasteList(text: string) {
    // formato libre: "NOMBRE, 10, M" por línea
    const rows = text
      .split(/\n+/)
      .map((l) => l.split(/[,;\t]+/).map((x) => x.trim()))
      .filter((r) => r[0]);
    if (!rows.length) return;
    setPlayers(
      rows.slice(0, 60).map((r, i) => ({
        name: (r[0] ?? "").toUpperCase().slice(0, 14),
        number: (r[1] ?? String(i + 1)).replace(/\D/g, "").slice(0, 2),
        size: (SIZES as readonly string[]).includes((r[2] ?? "").toUpperCase()) ? ((r[2] ?? "").toUpperCase() as Player["size"]) : "M",
      })),
    );
    toast.success(`${Math.min(rows.length, 60)} jugadores cargados`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const nums = players.map((p) => p.number).filter(Boolean);
    const dup = nums.find((n, i) => nums.indexOf(n) !== i);
    if (dup) {
      toast.error(`El número ${dup} está repetido.`);
      return;
    }
    setSending(true);
    const r = await postJSON<{ number: string; total: number }>("/api/team-order", { teamName: team, ...contact, design: { ...KITS[kit].cfg, pattern: pattern ?? KITS[kit].cfg.pattern, collar, sleeves, numberStyle, ...(printColor ? { printColor } : {}), kit: KITS[kit].name }, withShorts: shorts, withSocks: socks, players });
    const d = r.data;
    setSending(false);
    if (!r.ok) {
      setErrors(d.fields ?? {});
      toast.error(d.error ?? "No se pudo enviar el pedido.");
      return;
    }
    setDone(d);
  }

  if (done)
    return (
      <div className="wrap max-w-2xl pt-[calc(var(--nav-h)+80px)] text-center">
        <p className="eyebrow">Pedido de club {done.number}</p>
        <h1 className="display mt-3 text-7xl">Recibimos el pedido de {team}</h1>
        <p className="mt-4 text-lg text-chalk-2">
          Total estimado {formatCOP(done.total)}. Un asesor te escribe al {contact.phone} en menos de 24 horas para confirmar el diseño y coordinar el pago del 50% de
          anticipo.
        </p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="pt-[var(--nav-h)]">
      <section className="wrap grid gap-10 py-12 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="eyebrow">Uniformes para clubes</p>
          <h1 className="display mt-3 text-[clamp(2.4rem,6vw,5.4rem)]">Viste a todo el equipo</h1>
          <p className="mt-4 max-w-lg text-lg text-chalk-2">Desde 8 jugadores. Cada camiseta lleva su nombre y número, y te las entregamos marcadas por talla en 10 días hábiles.</p>
          <ul className="mt-8 grid gap-2">
            {TEAM_TIERS.map((t) => (
              <li key={t.min} className={`flex justify-between rounded-2xl border p-4 transition-colors ${t === tier ? "border-gold bg-gold/10" : "border-line"}`}>
                <span>{t.label}</span>
                <span className="font-semibold tabular-nums">{formatCOP(t.unit)} c/u</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-square overflow-hidden rounded-[32px] bg-[radial-gradient(70%_65%_at_50%_42%,#1b3a28_0%,#0c1912_75%)]">
          <ProductViewer model="jersey" config={cfg} flip={Math.PI} className="absolute inset-0" />
          <p className="absolute bottom-4 left-4 rounded-full bg-night/70 px-3 py-1.5 text-xs text-chalk-2">Vista previa: jugador {preview + 1}</p>
        </div>
      </section>

      <section className="wrap grid gap-10 border-t border-line py-12 lg:grid-cols-[360px_1fr]">
        <div className="space-y-8">
          <div className="field">
            <label htmlFor="team">Nombre del equipo</label>
            <input id="team" className="input" value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Deportivo La Floresta" aria-invalid={!!errors.teamName} />
            {errors.teamName && <p className="field-error">{errors.teamName}</p>}
          </div>
          <div>
            <p className="label mb-3">Diseño base</p>
            <div className="grid grid-cols-3 gap-2">
              {KITS.map((k, i) => (
                <button type="button" key={k.name} onClick={() => setKit(i)} aria-pressed={kit === i} className={`flex items-center gap-2 rounded-xl border p-2 text-left text-sm transition-colors ${kit === i ? "border-gold" : "border-line hover:border-chalk-2"}`}>
                  <span className="size-6 shrink-0 rounded-full ring-1 ring-white/15" style={{ background: `linear-gradient(90deg, ${k.cfg.base} 50%, ${k.cfg.secondary} 50%)` }} />
                  {k.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-3">Patrón</p>
            <div className="flex flex-wrap gap-2">
              {(["solid", "stripes", "hoops", "sash", "halves", "chevron"] as JerseyPattern[]).map((p) => (
                <button type="button" key={p} className="chip" data-on={(pattern ?? KITS[kit].cfg.pattern) === p} onClick={() => setPattern(p)}>
                  {{ solid: "Liso", stripes: "Rayas", hoops: "Franjas", sash: "Banda", halves: "Mitades", chevron: "Chevrón", pinstripe: "", fade: "" }[p]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-3">Cuello</p>
            <div className="flex flex-wrap gap-2">
              {([["v", "En V"], ["round", "Redondo"], ["polo", "Polo"]] as const).map(([id, l]) => (
                <button type="button" key={id} className="chip" data-on={collar === id} aria-pressed={collar === id} onClick={() => setCollar(id)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-3">Mangas</p>
            <div className="flex flex-wrap gap-2">
              {([["short", "Cortas"], ["long", "Largas"]] as const).map(([id, l]) => (
                <button type="button" key={id} className="chip" data-on={sleeves === id} aria-pressed={sleeves === id} onClick={() => setSleeves(id)}>
                  {l}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-chalk-2">El cuello y el largo de manga no cambian en la vista 3D; se fabrican como los elijas.</p>
          </div>
          <div>
            <p className="label mb-3">Estilo de nombres y números</p>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["modern", "Moderno"],
                  ["classic", "Clásico"],
                  ["outline", "Contorno"],
                ] as const
              ).map(([id, l]) => (
                <button type="button" key={id} className="chip" data-on={numberStyle === id} aria-pressed={numberStyle === id} onClick={() => setNumberStyle(id)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="label mb-3">Color de nombres y números</p>
            <div className="grid grid-cols-8 gap-2" role="radiogroup" aria-label="Color de nombres y números">
              {PRINT_COLORS.map((col) => (
                <button
                  type="button"
                  key={col}
                  role="radio"
                  aria-checked={printColor === col}
                  aria-label={col}
                  onClick={() => setPrintColor(col)}
                  className="aspect-square rounded-full ring-1 ring-white/15 transition-transform duration-150 hover:scale-110 aria-checked:ring-2 aria-checked:ring-gold aria-checked:ring-offset-2 aria-checked:ring-offset-night"
                  style={{ background: col }}
                />
              ))}
            </div>
            <button type="button" className="link mt-2 text-xs text-chalk-2" onClick={() => setPrintColor(null)}>
              {printColor ? "Volver al color automático" : "Automático: elegimos el color más legible"}
            </button>
          </div>
          <div className="space-y-2">
            <label className="flex min-h-12 items-center justify-between rounded-xl border border-line px-4">
              <span>Short a juego (+{formatCOP(SHORTS_ADD)})</span>
              <input type="checkbox" className="size-5 accent-[#8fd64a]" checked={shorts} onChange={(e) => setShorts(e.target.checked)} />
            </label>
            <label className="flex min-h-12 items-center justify-between rounded-xl border border-line px-4">
              <span>Medias (+{formatCOP(SOCKS_ADD)})</span>
              <input type="checkbox" className="size-5 accent-[#8fd64a]" checked={socks} onChange={(e) => setSocks(e.target.checked)} />
            </label>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="display text-4xl">Plantilla ({players.length})</h2>
            <details className="text-sm">
              <summary className="link cursor-pointer text-gold">Pegar lista desde Excel o WhatsApp</summary>
              <textarea
                className="input mt-2 w-full min-w-72"
                placeholder={"RINCÓN, 10, M\nVALDERRAMA, 8, L"}
                onBlur={(e) => e.target.value && pasteList(e.target.value)}
                aria-label="Pegar lista de jugadores"
              />
            </details>
          </div>
          {errors.players && <p className="field-error mt-2">{errors.players}</p>}
          <p className="mt-4 text-sm text-chalk-2">
            ¿Dudas con las tallas? Revisa la{" "}
            <Link href="/ayuda/tallas" target="_blank" className="link text-chalk">guía de tallas</Link> antes de enviar la lista.
          </p>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-night-2 text-left text-chalk-2">
                <tr>
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-2 py-3 font-semibold">Nombre en la espalda</th>
                  <th className="px-2 py-3 font-semibold">Número</th>
                  <th className="px-2 py-3 font-semibold">Talla</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {players.map((p, i) => (
                  <tr key={i} onFocus={() => setPreview(i)} className={preview === i ? "bg-night-2/60" : ""}>
                    <td className="px-4 text-mute">{i + 1}</td>
                    <td className="px-2 py-2">
                      <input className="input !min-h-10 uppercase" maxLength={14} value={p.name} onChange={(e) => upd(i, { name: e.target.value.toUpperCase() })} aria-label={`Nombre del jugador ${i + 1}`} />
                    </td>
                    <td className="px-2 py-2">
                      <input className="input !min-h-10 w-20 text-center" inputMode="numeric" maxLength={2} value={p.number} onChange={(e) => upd(i, { number: e.target.value.replace(/\D/g, "") })} aria-label={`Número del jugador ${i + 1}`} />
                    </td>
                    <td className="px-2 py-2">
                      <select className="input !min-h-10 w-24" value={p.size} onChange={(e) => upd(i, { size: e.target.value as Player["size"] })} aria-label={`Talla del jugador ${i + 1}`}>
                        {SIZES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="pr-2">
                      <button type="button" className="flex size-10 items-center justify-center rounded-full text-mute hover:text-chalk disabled:opacity-30" disabled={players.length <= 1} onClick={() => setPlayers((ps) => ps.filter((_, j) => j !== i))} aria-label={`Quitar jugador ${i + 1}`}>
                        <IconTrash size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn btn-ghost mt-3" onClick={() => setPlayers((ps) => [...ps, { name: "", number: "", size: "M" }])} disabled={players.length >= 60}>
            <IconPlus size={16} /> Agregar jugador
          </button>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {(
              [
                ["contactName", "Tu nombre", "text"],
                ["email", "Correo", "email"],
                ["phone", "Celular", "tel"],
                ["city", "Ciudad", "text"],
              ] as const
            ).map(([k, l, t]) => (
              <div className="field" key={k}>
                <label htmlFor={`c-${k}`}>{l}</label>
                <input id={`c-${k}`} type={t} className="input" value={contact[k]} onChange={(e) => setContact((c) => ({ ...c, [k]: k === "phone" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value }))} aria-invalid={!!errors[k]} />
                {errors[k] && <p className="field-error">{errors[k]}</p>}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-6 rounded-[24px] border border-line bg-night-2 p-6">
            <div>
              <p className="text-sm text-chalk-2">
                {players.length} uniformes × {formatCOP(unit)}
              </p>
              <p className="display text-5xl tabular-nums">{formatCOP(total)}</p>
              {next && <p className="text-sm text-gold">Con {next.min - players.length} jugadores más, cada camiseta baja a {formatCOP(next.unit)}.</p>}
            </div>
            <Btn className="btn btn-gold" pending={sending} disabled={players.length < 8} pendingLabel="Enviando pedido…">
              {players.length < 8 ? `Faltan ${8 - players.length} jugadores` : "Enviar pedido del club"}
            </Btn>
          </div>
        </div>
      </section>
    </form>
  );
}
