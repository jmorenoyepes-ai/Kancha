import { z } from "zod";
import { randomCode } from "@/lib/coupons";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { emailSchema, ok, parse } from "@/lib/api";
import { teamPrice } from "@/lib/team";
import { jerseyDesignSchema } from "@/lib/design";

const player = z.object({
  name: z.string().trim().max(14),
  number: z.string().regex(/^\d{0,2}$/, "Número de 0 a 99."),
  size: z.enum(["XS", "S", "M", "L", "XL", "XXL"]),
});

export async function POST(req: Request) {
  const p = await parse(
    req,
    z.object({
      teamName: z.string().trim().min(2, "Escribe el nombre del equipo.").max(40),
      contactName: z.string().trim().min(3, "Escribe tu nombre."),
      email: emailSchema,
      phone: z.string().trim().regex(/^3\d{9}$/, "Celular de 10 dígitos que empiece por 3."),
      city: z.string().trim().min(2, "Escribe la ciudad."),
      design: jerseyDesignSchema.omit({ name: true, number: true }),
      withShorts: z.boolean(),
      withSocks: z.boolean(),
      players: z.array(player).min(8, "El pedido de club es desde 8 jugadores.").max(60),
    }),
  );
  if ("res" in p) return p.res;
  const d = p.data;
  const s = await getSession();
  const { unit, total } = teamPrice(d.players.length, d.withShorts, d.withSocks);
  // fecha + 5 caracteres al azar: dos pedidos en el mismo instante no chocan
  const number = `CLB-${Date.now().toString(36).toUpperCase().slice(-5)}${randomCode("").slice(1, 4)}`;
  await prisma.teamOrder.create({
    data: {
      number,
      userId: s?.uid,
      teamName: d.teamName,
      contactName: d.contactName,
      email: d.email,
      phone: d.phone,
      city: d.city,
      design: { ...d.design, withShorts: d.withShorts, withSocks: d.withSocks } as object,
      players: d.players,
      quantity: d.players.length,
      unitPrice: unit,
      total,
    },
  });
  return ok({ ok: true, number, total });
}
