import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidateTag } from "next/cache";
import { getAdmin } from "@/lib/auth";
import { CATALOG_TAG } from "@/lib/products";
import { CATEGORIES, LINES, SPORTS } from "@/data/catalog";

const MODELS = ["jersey", "boot", "sneaker", "ball", "glove", "sock", "shinguard", "shorts", "bottle", "bag"] as const;
const ids = <T extends { id: string }>(xs: readonly T[]) => xs.map((x) => x.id) as [string, ...string[]];
import { fail, ok, parse } from "@/lib/api";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("product.update"),
    id: z.string(),
    price: z.number().int().min(1000).optional(),
    compareAt: z.number().int().min(0).nullable().optional(),
    active: z.boolean().optional(),
    featured: z.boolean().optional(),
    name: z.string().trim().min(3, "Mínimo 3 letras.").max(80).optional(),
    subtitle: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().min(10, "Mínimo 10 letras.").max(2000).optional(),
    colorName: z.string().trim().min(2).max(40).optional(),
    stock: z.record(z.string(), z.number().int().min(0).max(9999)).optional(),
    /** tallas nuevas para agregar al producto, con su stock inicial */
    addSizes: z.array(z.object({ size: z.string().trim().min(1).max(10), stock: z.number().int().min(0).max(9999) })).optional(),
  }),
  z.object({
    action: z.literal("product.create"),
    name: z.string().trim().min(3),
    subtitle: z.string().trim().min(2),
    description: z.string().trim().min(10),
    category: z.enum(ids(CATEGORIES)),
    sport: z.enum(ids(SPORTS)),
    line: z.enum(ids(LINES)),
    price: z.number().int().min(1000),
    model: z.enum(MODELS),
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
    expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
  }),
  z.object({ action: z.literal("coupon.toggle"), id: z.string(), active: z.boolean() }),
  z.object({ action: z.literal("team.status"), id: z.string(), status: z.string() }),
  z.object({ action: z.literal("message.handled"), id: z.string(), handled: z.boolean() }),
  z.object({
    action: z.literal("drop.save"),
    id: z.string().optional(),
    name: z.string().trim().min(3),
    tagline: z.string().trim().min(3),
    description: z.string().trim().min(10),
    price: z.number().int().min(1000),
    units: z.number().int().min(1),
    launchAt: z.string().datetime({ local: true, offset: true }),
    productSlug: z.string().optional(),
  }),
  z.object({ action: z.literal("drop.delete"), id: z.string() }),
]);

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// acciones que cambian lo que se ve en la tienda (productos, stock, drops)
const TOUCHES_CATALOG = new Set(["product.update", "product.create", "order.status", "drop.save", "drop.delete"]);

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return fail("No autorizado.", 403);
  const p = await parse(req, schema);
  if ("res" in p) return p.res;
  const res = await run(p.data);
  // el cambio se ve de inmediato en la tienda: la caché del catálogo se vence ya
  if (res.ok && TOUCHES_CATALOG.has(p.data.action)) revalidateTag(CATALOG_TAG, { expire: 0 });
  return res;
}

async function run(d: z.infer<typeof schema>) {
  switch (d.action) {
    case "product.update": {
      // "action" no es un campo del producto: si se manda a la base, Prisma rechaza toda la edición
      const { id, stock, addSizes, action: _action, compareAt, ...rest } = d;
      void _action;
      const product = await prisma.product.findUnique({ where: { id }, include: { variants: true } });
      if (!product) return fail("Producto no encontrado.", 404);
      const price = rest.price ?? product.price;
      // el precio "antes" solo tiene sentido si es mayor que el precio actual
      if (compareAt !== undefined && compareAt !== null && compareAt > 0 && compareAt <= price)
        return fail("El precio de antes debe ser mayor que el precio actual.", 422, { compareAt: "Debe ser mayor que el precio." });
      await prisma.product.update({ where: { id }, data: { ...rest, ...(compareAt !== undefined ? { compareAt: compareAt || null } : {}) } });
      if (stock) {
        const own = new Set(product.variants.map((v) => v.id));
        for (const [variantId, n] of Object.entries(stock)) {
          if (!own.has(variantId)) return fail("Una de las tallas no pertenece a este producto.", 422);
          await prisma.variant.update({ where: { id: variantId }, data: { stock: n } });
        }
      }
      for (const a of addSizes ?? []) {
        if (product.variants.some((v) => v.size.toLowerCase() === a.size.toLowerCase())) return fail(`La talla ${a.size} ya existe.`, 409);
        await prisma.variant.create({ data: { productId: id, size: a.size, stock: a.stock, sku: `${product.slug}-${a.size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-") } });
      }
      return ok();
    }
    case "product.create": {
      // freno a duplicados: el mismo producto (nombre y color) creado hace menos de un minuto es un doble clic
      const twin = await prisma.product.findFirst({ where: { name: d.name, colorName: d.colorName, createdAt: { gt: new Date(Date.now() - 60_000) } } });
      if (twin) return fail(`"${d.name}" en ${d.colorName} ya se creó hace un momento.`, 409);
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
      if (order.status === d.status) return ok();
      // un pedido cancelado o entregado ya no cambia (el stock ya se devolvió o el producto ya salió)
      if (order.status === "CANCELLED") return fail("Este pedido está cancelado: no se puede reactivar. Crea uno nuevo.", 409);
      if (order.status === "DELIVERED") return fail("Este pedido ya fue entregado: no se puede cambiar.", 409);
      // Al cancelar se devuelve el stock y el uso del cupón, todo junto o nada
      await prisma.$transaction(async (tx) => {
        if (d.status === "CANCELLED") {
          for (const it of order.items) {
            if (!it.productId) continue;
            await tx.variant.updateMany({ where: { productId: it.productId, size: it.size }, data: { stock: { increment: it.qty } } });
          }
          if (order.couponCode) await tx.coupon.updateMany({ where: { code: order.couponCode, uses: { gt: 0 } }, data: { uses: { decrement: 1 } } });
        }
        await tx.order.update({ where: { id: d.id }, data: { status: d.status } });
      });
      return ok();
    }
    case "coupon.create": {
      if (!d.percent && !d.amount) return fail("Define un porcentaje o un monto.", 422);
      if (await prisma.coupon.findUnique({ where: { code: d.code } })) return fail("Ese código ya existe.", 409, { code: "Ya existe." });
      await prisma.coupon.create({
        data: {
          code: d.code,
          percent: d.percent ?? null,
          amount: d.amount ?? null,
          minTotal: d.minTotal,
          maxUses: d.maxUses,
          expiresAt: d.expiresInDays ? new Date(Date.now() + d.expiresInDays * 86400000) : null,
        },
      });
      return ok();
    }
    case "coupon.toggle":
      await prisma.coupon.update({ where: { id: d.id }, data: { active: d.active } });
      return ok();
    case "team.status":
      await prisma.teamOrder.update({ where: { id: d.id }, data: { status: d.status } });
      return ok();
    case "message.handled":
      await prisma.contactMessage.update({ where: { id: d.id }, data: { handled: d.handled } });
      return ok();
    case "drop.save": {
      const data = { name: d.name, tagline: d.tagline, description: d.description, price: d.price, units: d.units, launchAt: new Date(d.launchAt) };
      if (d.id) await prisma.drop.update({ where: { id: d.id }, data });
      else {
        // un drop nuevo toma el modelo 3D de un producto existente
        const src = d.productSlug ? await prisma.product.findUnique({ where: { slug: d.productSlug } }) : null;
        if (!src) return fail("Elige el producto en el que se basa el drop.", 422, { productSlug: "Elige un producto." });
        if (await prisma.drop.findFirst({ where: { name: d.name, launchAt: new Date(d.launchAt) } })) return fail("Ese drop ya existe.", 409);
        let slug = slugify(d.name);
        if (await prisma.drop.findUnique({ where: { slug } })) slug += "-" + Date.now().toString(36).slice(-4);
        await prisma.drop.create({ data: { ...data, slug, model: src.model, config: src.config as Prisma.InputJsonValue } });
      }
      return ok({ ok: true });
    }
    case "drop.delete":
      await prisma.drop.delete({ where: { id: d.id } });
      return ok();
  }
}
