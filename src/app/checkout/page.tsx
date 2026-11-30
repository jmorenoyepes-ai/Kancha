import type { Metadata } from "next";
import Checkout from "@/components/checkout/Checkout";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pagar", robots: { index: false } };

export default async function Page() {
  const user = await getUser();
  return <Checkout user={user ? { email: user.email, name: user.name, phone: user.phone ?? "", city: user.city ?? "" } : null} />;
}
