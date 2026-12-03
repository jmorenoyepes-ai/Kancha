import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionFromToken } from "@/lib/auth";
import { EMBED_COOKIE } from "@/lib/embed";

// Puente de la app móvil: abre una página de la web dentro de la app (WebView), sin menú ni pie de página
// y con la misma sesión de la app. Así los juegos 3D y el visor de camisetas son exactamente los de la web.
const ALLOWED = ["/juegos/penaltis", "/juegos/portero", "/juegos/tanda", "/embed/camiseta"];

async function open(next: string | null, token: string | null, origin: string) {
  const path = next && ALLOWED.includes(next.split("?")[0]) ? next : "/embed/camiseta";
  const jar = await cookies();
  jar.set(EMBED_COOKIE, "1", { httpOnly: false, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  if (token) await sessionFromToken(token);
  return NextResponse.redirect(new URL(path, origin), 303);
}

/** GET /api/v1/embed?next=/juegos/penaltis (sin sesión) */
export async function GET(req: Request) {
  const u = new URL(req.url);
  return open(u.searchParams.get("next"), null, u.origin);
}

/** POST (formulario) next=/juegos/penaltis&token=<JWT de la app>: el token va en el cuerpo, no en la URL */
export async function POST(req: Request) {
  const u = new URL(req.url);
  const form = await req.formData().catch(() => null);
  return open((form?.get("next") as string) ?? null, (form?.get("token") as string) || null, u.origin);
}
