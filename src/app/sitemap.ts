import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kancha-iota.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/tienda", "/personaliza", "/drops", "/juegos", "/clubes", "/album", "/ayuda/envios", "/ayuda/devoluciones", "/ayuda/tallas", "/ayuda/contacto"];
  let products: { slug: string; createdAt: Date }[] = [];
  try {
    products = await prisma.product.findMany({ where: { active: true }, select: { slug: true, createdAt: true } });
  } catch {
    // sin base de datos el sitemap sigue sirviendo las páginas fijas
  }
  return [
    ...pages.map((p) => ({ url: `${BASE}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...products.map((p) => ({ url: `${BASE}/producto/${p.slug}`, lastModified: p.createdAt, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
