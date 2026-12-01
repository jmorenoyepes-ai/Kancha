import type { Metadata } from "next";
import GameLoader from "@/components/games/GameLoader";

export const metadata: Metadata = { title: "El muro" };

export default function Page() {
  return <GameLoader game="portero" />;
}
