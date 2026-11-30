import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { emailSchema, fail, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  const p = await parse(req, z.object({ dropId: z.string(), email: emailSchema }));
  if ("res" in p) return p.res;
  const drop = await prisma.drop.findUnique({ where: { id: p.data.dropId } });
  if (!drop) return fail("Ese lanzamiento no existe.", 404);
  await prisma.waitlistEntry.upsert({
    where: { dropId_email: p.data },
    update: {},
    create: p.data,
  });
  const count = await prisma.waitlistEntry.count({ where: { dropId: drop.id } });
  return ok({ ok: true, position: count });
}
