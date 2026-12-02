"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";


const COLS = [
  {
    title: "Tienda",
    links: [
      ["Camisetas", "/tienda?categoria=camisetas"],
      ["Guayos", "/tienda?categoria=botines"],
      ["Balones", "/tienda?categoria=balones"],
      ["Guantes de arquero", "/tienda?categoria=guantes"],
      ["Running y entrenamiento", "/tienda?deporte=running"],
    ],
  },
  {
    title: "KANCHA",
    links: [
      ["Personaliza tu camiseta", "/personaliza"],
      ["Uniformes para clubes", "/clubes"],
      ["Drops", "/drops"],
      ["Juegos y cupones", "/juegos"],
      ["App para Android", "/app"],
      ["Álbum de cromos", "/album"],
    ],
  },
  {
    title: "Ayuda",
    links: [
      ["Estado de mi pedido", "/ayuda/pedido"],
      ["Envíos y entregas", "/ayuda/envios"],
      ["Cambios y devoluciones", "/ayuda/devoluciones"],
      ["Guía de tallas", "/ayuda/tallas"],
      ["Contacto", "/ayuda/contacto"],
    ],
  },
];

export default function Footer() {
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  if (pathname.startsWith("/admin") || pathname.startsWith("/juegos/") || pathname === "/personaliza") return null;

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    const r = await fetch("/api/newsletter", { method: "POST", body: JSON.stringify({ email }), headers: { "content-type": "application/json" } });
    const d = await r.json();
    setSending(false);
    if (r.ok) {
      toast.success("Listo. Te avisamos antes de cada drop.");
      setEmail("");
    } else toast.error(d.error ?? "No pudimos guardar tu correo.");
  }

  return (
    <footer className="relative mt-24 border-t border-line bg-night-2">
      <div className="wrap grid gap-12 py-16 lg:grid-cols-[1.3fr_2fr]">
        <div className="max-w-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/kancha-logo.png" alt="KANCHA" width={180} height={176} className="h-auto w-40" />
          <p className="mt-5 text-chalk-2">
            Equipamiento de fútbol de marca propia, diseñado en Medellín y enviado a toda Colombia.
          </p>
          <form onSubmit={subscribe} className="mt-6 flex gap-2" noValidate>
            <label htmlFor="nl-email" className="sr-only">
              Correo electrónico
            </label>
            <input
              id="nl-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="input flex-1"
            />
            <button className="btn btn-primary" disabled={sending}>
              Avisarme
            </button>
          </form>
          <p className="mt-2 text-xs text-mute">Un correo antes de cada lanzamiento. Nada más.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map((c) => (
            <div key={c.title}>
              <h2 className="eyebrow">{c.title}</h2>
              <ul className="mt-4 space-y-1">
                {c.links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="link inline-flex min-h-9 items-center text-chalk-2 hover:text-chalk">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="wrap flex flex-col gap-3 py-6 text-sm text-mute sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 KANCHA. Proyecto de demostración: pagos simulados, ningún cobro es real.</p>
          <p className="flex gap-4">
            <Link href="/ayuda/terminos" className="link">
              Términos
            </Link>
            <Link href="/ayuda/privacidad" className="link">
              Privacidad
            </Link>
          </p>
        </div>
      </div>
      <p aria-hidden className="display pointer-events-none select-none overflow-hidden whitespace-nowrap text-center text-[22vw] leading-[0.75] text-night-3">
        KANCHA
      </p>
    </footer>
  );
}
