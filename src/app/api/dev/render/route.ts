import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

// Solo en desarrollo: recibe un render y lo guarda en public/renders/<clave>.webp
export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response("No disponible", { status: 404 });
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!/^[a-z]+-[0-9a-f]{8}$/.test(key)) return Response.json({ error: "Clave inválida" }, { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length < 500 || bytes.length > 3_000_000) return Response.json({ error: "Imagen inválida" }, { status: 400 });
  const dir = path.join(process.cwd(), "public", "renders");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${key}.webp`), bytes);
  return Response.json({ ok: true, bytes: bytes.length });
}
