import type { Metadata } from "next";
import Checkout from "@/components/checkout/Checkout";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pagar", robots: { index: false } };

export default async function Page() {
  const user = await getUser();
  // para pagar hay que tener cuenta: así el pedido aparece en "Mis pedidos" y se puede seguir
  if (!user) redirect("/cuenta/ingresar?volver=/checkout");
  return <Checkout user={{ email: user.email, name: user.name, phone: user.phone ?? "", city: user.city ?? "" }} />;
}
