import type { Metadata } from "next";
import GameLoader from "@/components/games/GameLoader";

export const metadata: Metadata = { title: "Racha de penaltis" };

export default function Page() {
  return <GameLoader game="penaltis" />;
}
