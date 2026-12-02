import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signSessionToken } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { error, json, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

const schema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

// Login para la app móvil: devuelve el token de sesión (válido 30 días) en vez de una cookie
export async function POST(req: Request) {
  if (!(await rateLimit("auth", 20, 10 * 60_000))) return error("Demasiados intentos. Espera unos minutos.", 429);
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return error("Escribe tu correo y tu contraseña.", 422);
  const user = await prisma.user.findUnique({ where: { email: body.data.email } });
  if (!user || !(await bcrypt.compare(body.data.password, user.passwordHash))) return error("Correo o contraseña incorrectos.", 401);
  const token = await signSessionToken({ uid: user.id, role: user.role, name: user.name });
  return json({ token, expiresIn: 60 * 60 * 24 * 30, user: { id: user.id, name: user.name, email: user.email } });
}
