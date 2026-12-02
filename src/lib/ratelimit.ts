import "server-only";
import { headers } from "next/headers";

// Límite de intentos por IP (ventana deslizante en memoria).
// En serverless cada instancia tiene su propia memoria: frena abusos simples, no ataques distribuidos.
const buckets = new Map<string, number[]>();

export async function rateLimit(name: string, max: number, windowMs: number) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "local").split(",")[0].trim();
  const key = `${name}:${ip}`;
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) return false;
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) buckets.clear(); // evita crecer sin límite
  return true;
}
