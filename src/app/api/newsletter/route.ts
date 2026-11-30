import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { emailSchema, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  const p = await parse(req, z.object({ email: emailSchema }));
  if ("res" in p) return p.res;
  await prisma.newsletterSub.upsert({ where: { email: p.data.email }, update: {}, create: { email: p.data.email } });
  return ok();
}
