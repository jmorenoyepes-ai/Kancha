import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signSessionToken } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { error, json, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

const schema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre.").max(60),
  email: z.string().trim().toLowerCase().email("Escribe un correo válido."),
  password: z.string().min(8, "La contraseña debe tener mínimo 8 caracteres.").max(100),
});

// Registro desde la app móvil: crea la cuenta (la misma de la web) y devuelve el token de sesión
export async function POST(req: Request) {
  if (!(await rateLimit("auth", 20, 10 * 60_000))) return error("Demasiados intentos. Espera unos minutos.", 429);
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return error(body.error.issues[0]?.message ?? "Revisa los datos.", 422);
  const { name, email, password } = body.data;
  if (await prisma.user.findUnique({ where: { email } })) return error("Ya hay una cuenta con ese correo. Ingresa con tu contraseña.", 409);
  const user = await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10) } });
  const token = await signSessionToken({ uid: user.id, role: user.role, name: user.name });
  return json({ token, expiresIn: 60 * 60 * 24 * 30, user: { id: user.id, name: user.name, email: user.email } }, 201);
}
