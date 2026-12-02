import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/ratelimit";
import { emailSchema, fail, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  if (!(await rateLimit("contact", 5, 10 * 60_000))) return fail("Enviaste muchos mensajes seguidos. Espera unos minutos.", 429);
  const p = await parse(
    req,
    z.object({
      name: z.string().trim().min(2, "Escribe tu nombre."),
      email: emailSchema,
      topic: z.string().min(2),
      message: z.string().trim().min(10, "Cuéntanos un poco más (mínimo 10 caracteres).").max(2000),
    }),
  );
  if ("res" in p) return p.res;
  await prisma.contactMessage.create({ data: p.data });
  return ok();
}
