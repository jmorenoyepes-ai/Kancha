"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "../account/LogoutButton";

const LINKS = [
  ["/admin", "Resumen"],
  ["/admin/pedidos", "Pedidos"],
  ["/admin/productos", "Productos"],
  ["/admin/cupones", "Cupones"],
  ["/admin/clubes", "Clubes"],
  ["/admin/drops", "Drops"],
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
      <div className="flex shrink-0 gap-1 lg:mt-6 lg:flex-col lg:border-t lg:border-line lg:pt-4">
        <Link href="/cuenta" className="flex min-h-11 items-center rounded-xl px-3 text-sm text-chalk-2 hover:bg-night-3 hover:text-chalk">
          Mis pedidos y cuenta
        </Link>
        <Link href="/" className="flex min-h-11 items-center rounded-xl px-3 text-sm text-chalk-2 hover:bg-night-3 hover:text-chalk">
          ← Ver la tienda
        </Link>
        <LogoutButton compact />
      </div>
    </nav>
  );
}
