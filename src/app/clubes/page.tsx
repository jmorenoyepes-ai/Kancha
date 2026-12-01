import type { Metadata } from "next";
import TeamBuilder from "@/components/clubs/TeamBuilder";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Uniformes para clubes", description: "Uniformes personalizados para tu equipo desde 8 jugadores, con nombre y número para cada uno." };

export default async function Page() {
  const user = await getUser();
  return <TeamBuilder user={user ? { name: user.name, email: user.email, phone: user.phone ?? "" } : null} />;
}
