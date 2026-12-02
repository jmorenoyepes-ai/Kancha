import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, getSession } from "@/lib/auth";
import { fail, ok, parse } from "@/lib/api";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("profile"),
    name: z.string().trim().min(2, "Escribe tu nombre.").max(60),
    phone: z
      .string()
      .trim()
      .regex(/^(3\d{9})?$/, "Celular de 10 dígitos que empiece por 3.")
      .optional(),
    city: z.string().trim().max(60).optional(),
  }),
  z.object({
    action: z.literal("password"),
    current: z.string().min(1, "Escribe tu contraseña actual."),
    next: z.string().min(8, "Mínimo 8 caracteres."),
  }),
]);

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return fail("Ingresa a tu cuenta.", 401);
  const p = await parse(req, schema);
  if ("res" in p) return p.res;
  const d = p.data;

  if (d.action === "profile") {
    const user = await prisma.user.update({
      where: { id: s.uid },
      data: { name: d.name, phone: d.phone || null, city: d.city || null },
    });
    // el nombre va dentro de la sesión: se renueva para que el menú lo muestre al instante
    await createSession({ uid: user.id, role: user.role, name: user.name });
    return ok();
  }

  const user = await prisma.user.findUnique({ where: { id: s.uid } });
  if (!user || !(await bcrypt.compare(d.current, user.passwordHash)))
    return fail("La contraseña actual no es correcta.", 403, { current: "La contraseña actual no es correcta." });
  await prisma.user.update({ where: { id: s.uid }, data: { passwordHash: await bcrypt.hash(d.next, 10) } });
  return ok();
}
