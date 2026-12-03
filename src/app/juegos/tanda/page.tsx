import type { Metadata } from "next";
import GameLoader from "@/components/games/GameLoader";

export const metadata: Metadata = { title: "Tanda de penales" };

export default function Page() {
  return <GameLoader game="tanda" />;
}
