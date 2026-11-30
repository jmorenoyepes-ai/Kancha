import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, ok, parse } from "@/lib/api";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("product.update"),
    id: z.string(),
    price: z.number().int().min(1000).optional(),
    compareAt: z.number().int().min(0).nullable().optional(),
    active: z.boolean().optional(),
    featured: z.boolean().optional(),
    stock: z.record(z.string(), z.number().int().min(0).max(9999)).optional(),
  }),
  z.object({
    action: z.literal("product.create"),
    name: z.string().trim().min(3),
    subtitle: z.string().trim().min(2),
    description: z.string().trim().min(10),
    category: z.string(),
    sport: z.string(),
    line: z.string(),
    price: z.number().int().min(1000),
    model: z.string(),
    config: z.record(z.string(), z.unknown()),
    colorName: z.string().min(2),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    sizes: z.array(z.string()).min(1),
    stock: z.number().int().min(0),
  }),
  z.object({ action: z.literal("order.status"), id: z.string(), status: z.enum(["PENDING", "PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"]) }),
  z.object({
    action: z.literal("coupon.create"),
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,20}$/, "4 a 20 letras, números o guiones."),
    percent: z.number().int().min(1).max(90).optional(),
    amount: z.number().int().min(1000).optional(),
    minTotal: z.number().int().min(0),
    maxUses: z.number().int().min(1).nullable(),
  }),
  z.object({ action: z.literal("coupon.toggle"), id: z.string(), active: z.boolean() }),
  z.object({ action: z.literal("team.status"), id: z.string(), status: z.string() }),
]);

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return fail("No autorizado.", 403);
  const p = await parse(req, schema);
  if ("res" in p) return p.res;
  const d = p.data;

  switch (d.action) {
    case "product.update": {
      const { id, stock, ...rest } = d;
      await prisma.product.update({ where: { id }, data: rest });
      if (stock) for (const [variantId, n] of Object.entries(stock)) await prisma.variant.update({ where: { id: variantId }, data: { stock: n } });
      return ok();
    }
    case "product.create": {
      let slug = slugify(`${d.name}-${d.colorName}`);
      if (await prisma.product.findUnique({ where: { slug } })) slug += "-" + Date.now().toString(36).slice(-4);
      const product = await prisma.product.create({
        data: {
          slug,
          name: d.name,
          subtitle: d.subtitle,
          description: d.description,
          category: d.category,
          sport: d.sport,
          line: d.line,
          price: d.price,
          model: d.model,
          config: d.config as Prisma.InputJsonValue,
          colorName: d.colorName,
          colorHex: d.colorHex,
          tags: [d.category, d.sport],
          features: [],
          isNew: true,
          variants: { create: d.sizes.map((size) => ({ size, stock: d.stock, sku: `${slug}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-") })) },
        },
      });
      return ok({ ok: true, slug: product.slug });
    }
    case "order.status": {
      const order = await prisma.order.findUnique({ where: { id: d.id }, include: { items: true } });
      if (!order) return fail("Pedido no encontrado.", 404);
      // Al cancelar se devuelve el stock
      if (d.status === "CANCELLED" && order.status !== "CANCELLED") {
        for (const it of order.items) {
          if (!it.productId) continue;
          await prisma.variant.updateMany({ where: { productId: it.productId, size: it.size }, data: { stock: { increment: it.qty } } });
        }
      }
      await prisma.order.update({ where: { id: d.id }, data: { status: d.status } });
      return ok();
    }
    case "coupon.create": {
      if (!d.percent && !d.amount) return fail("Define un porcentaje o un monto.", 422);
      if (await prisma.coupon.findUnique({ where: { code: d.code } })) return fail("Ese código ya existe.", 409, { code: "Ya existe." });
      await prisma.coupon.create({ data: { code: d.code, percent: d.percent ?? null, amount: d.amount ?? null, minTotal: d.minTotal, maxUses: d.maxUses } });
      return ok();
    }
    case "coupon.toggle":
      await prisma.coupon.update({ where: { id: d.id }, data: { active: d.active } });
      return ok();
    case "team.status":
      await prisma.teamOrder.update({ where: { id: d.id }, data: { status: d.status } });
      return ok();
  }
}
