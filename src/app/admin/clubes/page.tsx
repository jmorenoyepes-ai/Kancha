import { prisma } from "@/lib/prisma";
import { formatCOP, formatDateTime } from "@/lib/format";
import TeamStatus from "@/components/admin/TeamStatus";

export default async function Teams() {
  const teams = await prisma.teamOrder.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div>
      <h1 className="display text-5xl">Pedidos de club</h1>
      {teams.length === 0 && <p className="mt-6 text-chalk-2">Todavía no hay pedidos de clubes.</p>}
      <div className="mt-6 space-y-3">
        {teams.map((t) => {
          const players = t.players as { name: string; number: string; size: string }[];
          const design = t.design as { kit?: string; withShorts?: boolean; withSocks?: boolean; collar?: string; sleeves?: string; numberStyle?: string };
          return (
            <details key={t.id} className="rounded-[20px] border border-line">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-4 p-5">
                <span>
                  <span className="block font-semibold">
                    {t.teamName} · {t.number}
                  </span>
                  <span className="text-sm text-mute">
                    {t.contactName} · {t.phone} · {t.city} · {formatDateTime(t.createdAt)}
                  </span>
                </span>
                <span className="flex items-center gap-4">
                  <span className="tabular-nums">
                    {t.quantity} × {formatCOP(t.unitPrice)} = <strong>{formatCOP(t.total)}</strong>
                  </span>
                  <TeamStatus id={t.id} status={t.status} />
                </span>
              </summary>
              <div className="border-t border-line p-5 text-sm">
                <p className="text-chalk-2">
                  Diseño: {design.kit ?? "—"} · {design.withShorts ? "con short" : "sin short"} · {design.withSocks ? "con medias" : "sin medias"}
                  {design.collar && ` · cuello ${({ v: "en V", round: "redondo", polo: "polo" } as Record<string, string>)[design.collar] ?? design.collar}`}
                  {design.sleeves === "long" && " · manga larga"}
                  {design.numberStyle && design.numberStyle !== "modern" && ` · números ${design.numberStyle === "classic" ? "clásicos" : "con contorno"}`}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-1 sm:grid-cols-4">
                  {players.map((p, i) => (
                    <span key={i} className="rounded-lg bg-night-2 px-3 py-2">
                      #{p.number || "—"} {p.name || "(sin nombre)"} · {p.size}
                    </span>
                  ))}
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
