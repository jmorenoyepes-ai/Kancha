import "server-only";
import { NextResponse } from "next/server";
import { renderKey, renderUrl } from "@/three/renderKey";

// API pública v1: la consume la app móvil (Expo / React Native) y cualquier cliente externo.
// Respuestas JSON con CORS abierto (solo lectura pública; lo privado exige "Authorization: Bearer <token>").

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const json = (data: unknown, status = 200, cache?: string) =>
  NextResponse.json(data, { status, headers: { ...CORS, ...(cache ? { "Cache-Control": cache } : {}) } });
export const error = (message: string, status = 400, fields?: Record<string, string>) => json({ error: message, fields }, status);
export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

/** Origen público de la web (para devolver URLs absolutas de imágenes y modelos) */
export const originOf = (req: Request) => process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(req.url).origin;

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description?: string;
  category: string;
  sport: string;
  line: string;
  price: number;
  compareAt: number | null;
  model: string;
  config: unknown;
  colorName: string;
  colorHex: string;
  group: string | null;
  tags: string[];
  features?: string[];
  isNew: boolean;
  featured: boolean;
  variants?: { size: string; stock: number; sku: string }[];
};

/** Producto listo para la app: imagen pre-renderizada absoluta, precios en COP y tallas con stock */
export function serializeProduct(p: ProductRow, origin: string, full = false) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    category: p.category,
    sport: p.sport,
    line: p.line,
    price: p.price,
    compareAt: p.compareAt,
    currency: "COP",
    color: { name: p.colorName, hex: p.colorHex },
    group: p.group,
    tags: p.tags,
    isNew: p.isNew,
    featured: p.featured,
    image: origin + renderUrl(renderKey(p.model, p.config)),
    url: `${origin}/producto/${p.slug}`,
    // la app puede dibujar el modelo 3D (o no): tipo de modelo y parámetros de color
    model: { type: p.model, config: p.config },
    ...(p.variants ? { sizes: p.variants.map((v) => ({ size: v.size, sku: v.sku, inStock: v.stock > 0 })) } : {}),
    ...(full ? { description: p.description, features: p.features } : {}),
  };
}
