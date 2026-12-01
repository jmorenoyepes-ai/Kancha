"use client";
import dynamic from "next/dynamic";

const Penalties = dynamic(() => import("./Penalties"), { ssr: false, loading: () => <div className="skeleton h-svh" /> });
const Keeper = dynamic(() => import("./Keeper"), { ssr: false, loading: () => <div className="skeleton h-svh" /> });

export default function GameLoader({ game }: { game: "penaltis" | "portero" }) {
  return game === "penaltis" ? <Penalties /> : <Keeper />;
}
