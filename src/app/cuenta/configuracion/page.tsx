import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import ProfileForm from "@/components/account/ProfileForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configuración de la cuenta", robots: { index: false } };

export default async function Settings() {
  const user = await getUser();
  if (!user) redirect("/cuenta/ingresar?volver=/cuenta/configuracion");
  return (
    <div className="wrap max-w-3xl pt-[calc(var(--nav-h)+48px)]">
      <Link href="/cuenta" className="link text-sm text-chalk-2">
        ← Volver a mi cuenta
      </Link>
      <h1 className="display mt-4 text-[clamp(2.4rem,6vw,5rem)]">Configuración</h1>
      <p className="mt-2 text-chalk-2">{user.email}</p>
      <ProfileForm user={{ name: user.name, phone: user.phone ?? "", city: user.city ?? "" }} />
    </div>
  );
}
