import { prisma } from "@/lib/prisma";
import ProductRow from "@/components/admin/ProductRow";
import NewProduct from "@/components/admin/NewProduct";

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const products = await prisma.product.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {},
    include: { variants: true, _count: { select: { orderItems: true } } },
    orderBy: [{ category: "asc" }, { createdAt: "asc" }],
  });
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-5xl">Productos ({products.length})</h1>
        <form>
          <input name="q" defaultValue={q} placeholder="Buscar producto" className="input" aria-label="Buscar producto" />
        </form>
      </div>
      <NewProduct />
      <div className="mt-6 space-y-2">
        {products.map((p) => (
          <ProductRow
            key={p.id}
            p={{
              id: p.id,
              slug: p.slug,
              name: p.name,
              subtitle: p.subtitle,
              description: p.description,
              colorName: p.colorName,
              category: p.category,
              price: p.price,
              compareAt: p.compareAt,
              active: p.active,
              featured: p.featured,
              model: p.model,
              config: p.config as Record<string, unknown>,
              sold: p._count.orderItems,
              variants: p.variants.map((v) => ({ id: v.id, size: v.size, stock: v.stock })),
            }}
          />
        ))}
      </div>
    </div>
  );
}
