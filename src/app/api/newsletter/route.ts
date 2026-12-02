import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/ratelimit";
import { emailSchema, fail, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  if (!(await rateLimit("newsletter", 5, 10 * 60_000))) return fail("Demasiados intentos. Espera unos minutos.", 429);
  const p = await parse(req, z.object({ email: emailSchema }));
  if ("res" in p) return p.res;
  await prisma.newsletterSub.upsert({ where: { email: p.data.email }, update: {}, create: { email: p.data.email } });
  return ok();
}
