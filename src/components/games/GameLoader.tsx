"use client";
import dynamic from "next/dynamic";

const Penalties = dynamic(() => import("./Penalties"), { ssr: false, loading: () => <div className="skeleton h-svh" /> });
const Keeper = dynamic(() => import("./Keeper"), { ssr: false, loading: () => <div className="skeleton h-svh" /> });
const Shootout = dynamic(() => import("./Shootout"), { ssr: false, loading: () => <div className="skeleton h-svh" /> });

export default function GameLoader({ game }: { game: "penaltis" | "portero" | "tanda" }) {
  return game === "penaltis" ? <Penalties /> : game === "portero" ? <Keeper /> : <Shootout />;
}
