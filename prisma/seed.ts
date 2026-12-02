import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CATALOG, initialStock } from "../src/data/catalog";
import { DROPS } from "../src/data/drops";

const prisma = new PrismaClient();

function sku(slug: string, size: string) {
  return `${slug}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-");
}

async function main() {
  // Usuarios demo
  const hash = await bcrypt.hash("kancha123", 10);
  await prisma.user.upsert({
    where: { email: "admin@kancha.test" },
    update: {},
    create: { email: "admin@kancha.test", name: "Administración KANCHA", passwordHash: hash, role: "ADMIN" },
  });
  await prisma.user.upsert({
    where: { email: "hincha@kancha.test" },
    update: {},
    create: { email: "hincha@kancha.test", name: "Hincha de prueba", passwordHash: hash, city: "Medellín" },
  });

  // Productos: solo se crean si no existen. Nunca se pisan precios, textos ni stock editados en el admin.
  for (const p of CATALOG) {
    const data = {
      name: p.name,
      subtitle: p.subtitle,
      description: p.description,
      category: p.category,
      sport: p.sport,
      line: p.line,
      price: p.price,
      compareAt: p.compareAt ?? null,
      model: p.model,
      config: p.config as Prisma.InputJsonValue,
      colorName: p.colorName,
      colorHex: p.colorHex,
      group: p.group ?? null,
      tags: p.tags,
      features: p.features,
      featured: !!p.featured,
      isNew: !!p.isNew,
    };
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: { slug: p.slug, ...data },
    });
    for (const size of p.sizes) {
      await prisma.variant.upsert({
        where: { sku: sku(p.slug, size) },
        update: {},
        create: { productId: product.id, size, stock: initialStock(p.slug, size), sku: sku(p.slug, size) },
      });
    }
  }

  // Cupones de la casa
  const coupons = [
    { code: "BIENVENIDO10", percent: 10, minTotal: 0, maxUses: null },
    { code: "PRIMERTIEMPO", amount: 30000, minTotal: 200000, maxUses: 500 },
  ];
  for (const c of coupons) {
    await prisma.coupon.upsert({ where: { code: c.code }, update: {}, create: { ...c, source: "admin" } });
  }

  // Drops
  for (const d of DROPS) {
    const exists = await prisma.drop.findUnique({ where: { slug: d.slug } });
    if (exists) continue;
    const launchAt = new Date(Date.now() + d.daysFromSeed * 86400000);
    launchAt.setHours(19, 0, 0, 0);
    await prisma.drop.create({
      data: {
        slug: d.slug,
        name: d.name,
        tagline: d.tagline,
        description: d.description,
        model: d.model,
        config: d.config as Prisma.InputJsonValue,
        price: d.price,
        launchAt,
        units: d.units,
      },
    });
  }

  const count = await prisma.product.count();
  console.log(`✔ Seed lista: ${count} productos, ${DROPS.length} drops, usuarios demo creados.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
