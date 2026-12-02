import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/ratelimit";
import { emailSchema, fail, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  if (!(await rateLimit("waitlist", 10, 10 * 60_000))) return fail("Demasiados intentos. Espera unos minutos.", 429);
  const p = await parse(req, z.object({ dropId: z.string(), email: emailSchema }));
  if ("res" in p) return p.res;
  const drop = await prisma.drop.findUnique({ where: { id: p.data.dropId } });
  if (!drop) return fail("Ese lanzamiento no existe.", 404);
  if (drop.launchAt <= new Date()) return fail("Este drop ya salió a la venta: la lista de espera está cerrada.", 409);
  await prisma.waitlistEntry.upsert({
    where: { dropId_email: p.data },
    update: {},
    create: p.data,
  });
  const count = await prisma.waitlistEntry.count({ where: { dropId: drop.id } });
  return ok({ ok: true, position: count });
}
