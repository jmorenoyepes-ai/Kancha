import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin, getSession } from "@/lib/auth";
import { Logo } from "@/components/icons";
import AdminNav from "@/components/admin/AdminNav";

export const metadata = { title: "Administración", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/cuenta/ingresar?volver=/admin");
  const admin = await getAdmin();
  if (!admin) redirect("/cuenta");
  return (
    <div className="grid min-h-svh lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-line bg-night-2 p-5 lg:sticky lg:top-0 lg:h-svh lg:border-b-0 lg:border-r">
        <Link href="/" aria-label="Volver a la tienda">
          <Logo />
        </Link>
        <p className="mt-1 text-xs text-mute">Panel de administración</p>
        <AdminNav />
        <p className="mt-8 hidden text-xs text-mute lg:block">Sesión: {s.name}</p>
      </aside>
      <div className="min-w-0 p-5 md:p-10">{children}</div>
    </div>
  );
}
