import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCOP, formatDateTime } from "@/lib/format";
import ProductImage from "@/components/ProductImage";
import Countdown from "@/components/Countdown";
import WaitlistForm from "@/components/WaitlistForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Drops", description: "Lanzamientos de edición limitada de KANCHA con cuenta regresiva y lista de espera." };

export default async function Drops() {
  const drops = await prisma.drop.findMany({ orderBy: { launchAt: "asc" }, include: { _count: { select: { waitlist: true } } } });
  return (
    <div className="pt-[calc(var(--nav-h)+48px)]">
      <div className="wrap">
        <p className="eyebrow">Ediciones limitadas</p>
        <h1 data-split className="display mt-3 text-[clamp(2.4rem,8vw,7rem)]">Drops</h1>
        <p className="mt-4 max-w-xl text-lg text-chalk-2">Pocas unidades, fecha fija. Quien está en la lista recibe el enlace de compra una hora antes que el resto.</p>
      </div>
      <div className="mt-12 space-y-4">
        {drops.map((d, i) => (
          <section key={d.id} className={`border-t border-line ${i % 2 ? "bg-night-2" : ""}`} aria-labelledby={`d-${d.id}`}>
            <div className={`wrap grid items-center gap-10 py-16 lg:grid-cols-2 ${i % 2 ? "lg:[&>*:first-child]:order-2" : ""}`}>
              <div className="relative aspect-square overflow-hidden rounded-[32px] bg-[radial-gradient(70%_60%_at_50%_45%,#2a2410_0%,#0c1912_75%)]">
                <ProductImage model={d.model} config={d.config as Record<string, unknown>} alt={d.name} className="absolute inset-[10%]" />
                <span className="absolute left-5 top-5 rounded-full bg-gold px-3 py-1.5 text-xs font-bold uppercase text-night">{d.units.toLocaleString("es-CO")} unidades</span>
              </div>
              <div>
                <p className="eyebrow">{formatDateTime(d.launchAt)}</p>
                <h2 id={`d-${d.id}`} className="display mt-3 text-[clamp(2.2rem,5vw,4.6rem)]">
                  {d.name}
                </h2>
                <p className="mt-1 text-chalk-2">{d.tagline}</p>
                <p className="mt-4 max-w-md text-chalk-2">{d.description}</p>
                <div className="mt-8">
                  <Countdown to={d.launchAt.toISOString()} />
                </div>
                <p className="mt-6 text-chalk-2">
                  <strong className="text-chalk">{formatCOP(d.price)}</strong> · {d._count.waitlist} personas en la lista
                </p>
                {d.launchAt <= new Date() ? (
                  <Link href={`/tienda?q=${encodeURIComponent(d.name.split(" ")[0])}`} className="btn btn-gold mt-6">
                    Comprar ahora
                  </Link>
                ) : (
                  <WaitlistForm dropId={d.id} />
                )}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
