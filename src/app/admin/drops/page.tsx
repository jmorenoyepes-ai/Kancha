import { prisma } from "@/lib/prisma";
import DropEditor from "@/components/admin/DropEditor";

export default async function AdminDrops() {
  const [drops, products] = await Promise.all([
    prisma.drop.findMany({ orderBy: { launchAt: "asc" }, include: { _count: { select: { waitlist: true } } } }),
    prisma.product.findMany({ where: { active: true }, select: { slug: true, name: true, colorName: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <div>
      <h1 className="display text-5xl">Drops</h1>
      <p className="mt-2 text-chalk-2">Lanzamientos con cuenta regresiva. Al llegar la fecha, la lista de espera se cierra y aparece el botón de compra.</p>
      <DropEditor products={products} />
      <div className="mt-8 space-y-3">
        {drops.map((d) => (
          <DropEditor
            key={d.id}
            products={products}
            drop={{
              id: d.id,
              name: d.name,
              tagline: d.tagline,
              description: d.description,
              price: d.price,
              units: d.units,
              launchAt: d.launchAt.toISOString(),
              waitlist: d._count.waitlist,
            }}
          />
        ))}
      </div>
    </div>
  );
}
