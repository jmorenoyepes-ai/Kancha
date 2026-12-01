"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/admin", "Resumen"],
  ["/admin/pedidos", "Pedidos"],
  ["/admin/productos", "Productos"],
  ["/admin/cupones", "Cupones"],
  ["/admin/clubes", "Clubes"],
  ["/admin/mensajes", "Mensajes"],
];

export default function AdminNav() {
  const path = usePathname();
  return (
    <nav className="mt-6 flex gap-1 overflow-x-auto lg:flex-col" aria-label="Administración">
      {LINKS.map(([href, label]) => {
        const on = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm font-semibold transition-colors ${on ? "bg-chalk text-night" : "text-chalk-2 hover:bg-night-3 hover:text-chalk"}`}
          >
            {label}
          </Link>
        );
      })}
      <Link href="/" className="flex min-h-11 shrink-0 items-center rounded-xl px-3 text-sm text-mute hover:text-chalk lg:mt-4">
        ← Ver la tienda
      </Link>
    </nav>
  );
}
