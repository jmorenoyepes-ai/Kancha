"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useCart, cartCount } from "@/lib/cart";
import { useSound } from "@/lib/sound";
import { IconBag, IconClose, IconMenu, IconSearch, IconSoundOff, IconSoundOn, IconUser, Logo } from "./icons";
import SearchOverlay from "./SearchOverlay";
import { lenis } from "./Providers";

const SHOP = [
  { href: "/tienda?categoria=camisetas", label: "Camisetas", note: "Partido y retro" },
  { href: "/tienda?categoria=botines", label: "Guayos", note: "FG, sintética y sala" },
  { href: "/tienda?categoria=balones", label: "Balones", note: "Termosellados y cosidos" },
  { href: "/tienda?categoria=guantes", label: "Guantes de arquero", note: "Línea Muro" },
  { href: "/tienda?categoria=accesorios", label: "Medias y canilleras", note: "Para el partido" },
  { href: "/tienda?deporte=running", label: "Running", note: "Línea Ritmo" },
  { href: "/tienda?deporte=baloncesto", label: "Baloncesto", note: "Línea Aro" },
  { href: "/tienda?deporte=entrenamiento", label: "Entrenamiento", note: "Maletines y termos" },
];

const LINKS = [
  { href: "/personaliza", label: "Personaliza" },
  { href: "/drops", label: "Drops" },
  { href: "/juegos", label: "Juegos" },
  { href: "/clubes", label: "Clubes" },
  { href: "/album", label: "Álbum" },
  { href: "/app", label: "Descargar app" },
];

export default function Nav({ session }: { session: { name: string; role: string } | null }) {
  const pathname = usePathname();
  const items = useCart((s) => s.items);
  const setOpen = useCart((s) => s.setOpen);
  const sound = useSound();
  const [mounted, setMounted] = useState(false);
  const [mega, setMega] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const count = mounted ? cartCount(items) : 0;

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    setMega(false);
    setMobile(false);
  }, [pathname]);
  useEffect(() => {
    if (mobile) lenis?.stop();
    else lenis?.start();
    document.documentElement.style.overflow = mobile ? "hidden" : "";
  }, [mobile]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !(e.target instanceof HTMLInputElement))) {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  if (pathname.startsWith("/admin")) return null;

  const solid = scrolled || mega || pathname !== "/";

  return (
    <>
      <header
        className="fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300"
        style={{
          background: solid ? "color-mix(in oklab, #07100b 82%, transparent)" : "transparent",
          backdropFilter: solid ? "blur(14px) saturate(1.2)" : "none",
          borderBottom: `1px solid ${solid ? "#22362a" : "transparent"}`,
        }}
        onMouseLeave={() => setMega(false)}
      >
        <nav className="wrap flex h-[var(--nav-h)] items-center gap-6" aria-label="Principal">
          <Link href="/" className="shrink-0 text-chalk" aria-label="KANCHA, inicio">
            <Logo />
          </Link>

          <ul className="hidden items-center gap-1 lg:flex">
            <li>
              <button
                className="flex min-h-11 items-center rounded-full px-3.5 text-[0.95rem] font-semibold text-chalk-2 transition-colors hover:text-chalk"
                aria-expanded={mega}
                aria-controls="mega-tienda"
                onMouseEnter={() => setMega(true)}
                onClick={() => setMega((v) => !v)}
              >
                Tienda
              </button>
            </li>
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onMouseEnter={() => setMega(false)}
                  className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.95rem] font-semibold text-chalk-2 transition-colors hover:text-chalk aria-[current=page]:text-chalk ${l.href === "/app" ? "ml-1 ring-1 ring-line hover:ring-chalk/40" : ""}`}
                  aria-current={pathname.startsWith(l.href) ? "page" : undefined}
                >
                  {l.href === "/app" ? (
                    <>
                      <span aria-hidden className="size-1.5 rounded-full bg-gold" />
                      <span className="whitespace-nowrap xl:hidden">App</span>
                      <span className="hidden whitespace-nowrap xl:inline">{l.label}</span>
                    </>
                  ) : (
                    l.label
                  )}
                </Link>
              </li>
            ))}
          </ul>

          <div className="ml-auto flex items-center gap-1">
            <NavIcon label="Buscar productos" onClick={() => setSearch(true)}>
              <IconSearch />
            </NavIcon>
            <NavIcon label={sound.enabled ? "Silenciar sonido de estadio" : "Activar sonido de estadio"} onClick={sound.toggle} pressed={sound.enabled}>
              {sound.enabled ? <IconSoundOn /> : <IconSoundOff />}
            </NavIcon>
            <Link
              href={session ? (session.role === "ADMIN" ? "/admin" : "/cuenta") : "/cuenta/ingresar"}
              className="hidden size-11 items-center justify-center rounded-full text-chalk-2 transition-colors hover:bg-night-3 hover:text-chalk sm:flex"
              aria-label={session ? `Mi cuenta (${session.name})` : "Ingresar"}
            >
              <IconUser />
            </Link>
            <button
              onClick={() => setOpen(true)}
              className="relative flex size-11 items-center justify-center rounded-full text-chalk-2 transition-[color,background-color,transform] duration-150 hover:bg-night-3 hover:text-chalk active:scale-95"
              aria-label={`Abrir carrito, ${count} productos`}
            >
              <IconBag />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", duration: 0.35, bounce: 0.35 }}
                    className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-night"
                  >
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
            <button
              className="flex size-11 items-center justify-center rounded-full text-chalk lg:hidden"
              onClick={() => setMobile(true)}
              aria-label="Abrir menú"
              aria-expanded={mobile}
            >
              <IconMenu />
            </button>
          </div>
        </nav>

        {/* Mega menú de tienda */}
        <AnimatePresence>
          {mega && (
            <motion.div
              id="mega-tienda"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="hidden border-t border-line lg:block"
            >
              <div className="wrap grid grid-cols-[1fr_1fr_1fr_1fr_1.2fr] gap-2 py-6">
                {SHOP.map((s) => (
                  <Link key={s.href} href={s.href} className="group rounded-2xl p-4 transition-colors hover:bg-night-3">
                    <span className="display block text-2xl">{s.label}</span>
                    <span className="mt-1 block text-sm text-mute group-hover:text-chalk-2">{s.note}</span>
                  </Link>
                ))}
                <Link
                  href="/tienda"
                  className="col-start-5 row-span-2 row-start-1 flex flex-col justify-between rounded-2xl bg-pitch p-5 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <span className="eyebrow !text-chalk/80">Todo el catálogo</span>
                  <span className="display text-4xl">
                    Ver toda
                    <br />
                    la tienda
                  </span>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Menú móvil a pantalla completa */}
      <AnimatePresence>
        {mobile && (
          <motion.div
            className="fixed inset-0 z-[70] flex flex-col bg-night lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label="Menú"
          >
            <div className="wrap flex h-[var(--nav-h)] items-center justify-between">
              <Logo />
              <button className="flex size-11 items-center justify-center" onClick={() => setMobile(false)} aria-label="Cerrar menú">
                <IconClose />
              </button>
            </div>
            <div className="wrap flex flex-1 flex-col gap-1 overflow-y-auto pb-10 pt-4">
              {[{ href: "/tienda", label: "Tienda" }, ...LINKS, { href: session ? "/cuenta" : "/cuenta/ingresar", label: session ? "Mi cuenta" : "Ingresar" }].map((l, i) => (
                <motion.div
                  key={l.href}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.04 + i * 0.035, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                >
                  <Link href={l.href} className="display block py-2 text-[2.3rem] sm:text-5xl">
                    {l.label}
                  </Link>
                </motion.div>
              ))}
              <div className="mt-6 flex flex-wrap gap-2">
                {SHOP.map((s) => (
                  <Link key={s.href} href={s.href} className="chip">
                    {s.label}
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <SearchOverlay open={search} onClose={() => setSearch(false)} />
    </>
  );
}

function NavIcon({ children, label, onClick, pressed }: { children: React.ReactNode; label: string; onClick: () => void; pressed?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className="flex size-11 items-center justify-center rounded-full text-chalk-2 transition-[color,background-color,transform] duration-150 hover:bg-night-3 hover:text-chalk active:scale-95 aria-pressed:text-gold"
    >
      {children}
    </button>
  );
}
