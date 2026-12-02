import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CATEGORY_TILES, GAME_ART } from "@/data/showcase";
import RenderAll from "./RenderAll";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pre-render (desarrollo)", robots: { index: false } };

// Página de desarrollo: genera public/renders/*.webp para todo el catálogo
export default async function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  const [products, drops] = await Promise.all([
    prisma.product.findMany({ select: { slug: true, model: true, config: true } }),
    prisma.drop.findMany({ select: { slug: true, model: true, config: true } }),
  ]);
  const jobs = [
    ...products.map((p) => ({ id: p.slug, model: p.model, config: p.config as Record<string, unknown> })),
    ...drops.map((d) => ({ id: `drop-${d.slug}`, model: d.model, config: d.config as Record<string, unknown> })),
    ...CATEGORY_TILES.map((c) => ({ id: `cat-${c.label}`, model: c.model, config: c.config as Record<string, unknown> })),
    ...Object.entries(GAME_ART).map(([k, g]) => ({ id: `game-${k}`, model: g.model, config: g.config as Record<string, unknown> })),
  ];
  return <RenderAll jobs={jobs} />;
}
