import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { emailSchema, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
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
