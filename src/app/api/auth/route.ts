import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession } from "@/lib/auth";
import { emailSchema, fail, ok, parse } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), email: emailSchema, password: z.string().min(1, "Escribe tu contraseña.") }),
  z.object({
    action: z.literal("register"),
    name: z.string().trim().min(2, "Escribe tu nombre."),
    email: emailSchema,
    password: z.string().min(8, "Mínimo 8 caracteres."),
  }),
  z.object({ action: z.literal("logout") }),
]);

// Freno simple contra fuerza bruta (por proceso)
const attempts = new Map<string, { n: number; until: number }>();

export async function POST(req: Request) {
  const p = await parse(req, schema);
  if ("res" in p) return p.res;
  const d = p.data;

  if (d.action === "logout") {
    await destroySession();
    return ok();
  }

  if (!(await rateLimit("auth", 20, 10 * 60_000))) return fail("Demasiados intentos. Espera unos minutos.", 429);

  if (d.action === "register") {
    const exists = await prisma.user.findUnique({ where: { email: d.email } });
    if (exists) return fail("Ya hay una cuenta con ese correo. Ingresa con tu contraseña.", 409, { email: "Ese correo ya tiene cuenta." });
    const user = await prisma.user.create({
      data: { name: d.name, email: d.email, passwordHash: await bcrypt.hash(d.password, 10) },
    });
    await createSession({ uid: user.id, role: user.role, name: user.name });
    return ok({ ok: true, role: user.role });
  }

  const a = attempts.get(d.email);
  if (a && a.until > Date.now()) return fail("Demasiados intentos. Espera un minuto e inténtalo de nuevo.", 429);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  if (!user || !(await bcrypt.compare(d.password, user.passwordHash))) {
    const n = (a?.n ?? 0) + 1;
    attempts.set(d.email, { n, until: n >= 5 ? Date.now() + 60000 : 0 });
    return fail("Correo o contraseña incorrectos.", 401);
  }
  attempts.delete(d.email);
  await createSession({ uid: user.id, role: user.role, name: user.name });
  return ok({ ok: true, role: user.role });
}
