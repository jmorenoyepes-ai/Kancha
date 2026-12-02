import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import HandledToggle from "@/components/admin/HandledToggle";

export default async function Messages() {
  const [messages, subs, waitlist] = await Promise.all([
    prisma.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 100 }),
    prisma.newsletterSub.count(),
    prisma.waitlistEntry.groupBy({ by: ["dropId"], _count: true }),
  ]);
  const drops = await prisma.drop.findMany({ select: { id: true, name: true } });
  return (
    <div>
      <h1 className="display text-5xl">Mensajes y listas</h1>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[20px] border border-line bg-night-2 p-5">
          <p className="text-sm text-chalk-2">Suscriptores</p>
          <p className="display text-4xl">{subs}</p>
        </div>
        {drops.map((d) => (
          <div key={d.id} className="rounded-[20px] border border-line bg-night-2 p-5">
            <p className="truncate text-sm text-chalk-2">Lista: {d.name}</p>
            <p className="display text-4xl">{waitlist.find((w) => w.dropId === d.id)?._count ?? 0}</p>
          </div>
        ))}
      </div>
      <ul className="mt-8 space-y-3">
        {messages.length === 0 && <li className="text-chalk-2">No hay mensajes.</li>}
        {messages.map((m) => (
          <li key={m.id} className={`rounded-[20px] border p-5 ${m.handled ? "border-line opacity-60" : "border-gold/40"}`}>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <span className="font-semibold">
                {m.name} · <a href={`mailto:${m.email}`} className="link text-gold">{m.email}</a>
              </span>
              <span className="flex items-center gap-3 text-mute">
                {m.topic} · {formatDateTime(m.createdAt)}
                <HandledToggle id={m.id} handled={m.handled} />
              </span>
            </div>
            <p className="mt-2 whitespace-pre-line text-chalk-2">{m.message}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
