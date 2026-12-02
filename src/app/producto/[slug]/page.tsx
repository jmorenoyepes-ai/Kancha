import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { cards } from "@/lib/products";
import ProductCard from "@/components/ProductCard";
import ProductBuy from "@/components/shop/ProductBuy";
import Reviews from "@/components/shop/Reviews";
import { CATEGORIES } from "@/data/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await prisma.product.findUnique({ where: { slug }, select: { name: true, subtitle: true, description: true } });
  if (!p) return { title: "Producto" };
  return { title: `${p.name} · ${p.subtitle}`, description: p.description };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug === "camiseta-a-tu-medida") redirect("/personaliza");
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      variants: { orderBy: { size: "asc" } },
      reviews: { orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
    },
  });
  if (!product || !product.active) notFound();

  const session = await getSession();
  const [siblings, related, fav, bought] = await Promise.all([
    product.group
      ? prisma.product.findMany({ where: { group: product.group, active: true }, select: { slug: true, colorName: true, colorHex: true }, orderBy: { createdAt: "asc" } })
      : Promise.resolve([]),
    cards({ where: { active: true, category: product.category, id: { not: product.id }, ...(product.group ? { NOT: { group: product.group } } : {}) }, take: 4, orderBy: { featured: "desc" } }),
    session ? prisma.favorite.findUnique({ where: { userId_productId: { userId: session.uid, productId: product.id } } }) : null,
    session ? prisma.orderItem.findFirst({ where: { productId: product.id, order: { userId: session.uid } } }) : null,
  ]);

  // orden lógico de tallas
  const order = ["XS", "S", "M", "L", "XL", "XXL", "S/M", "L/XL"];
  const variants = [...product.variants].sort((a, b) => {
    const ia = order.indexOf(a.size), ib = order.indexOf(b.size);
    if (ia >= 0 && ib >= 0) return ia - ib;
    return parseFloat(a.size) - parseFloat(b.size) || a.size.localeCompare(b.size);
  });
  const cat = CATEGORIES.find((c) => c.id === product.category);
  const avg = product.reviews.length ? product.reviews.reduce((a, r) => a + r.rating, 0) / product.reviews.length : 0;

  return (
    <div className="pt-[var(--nav-h)]">
      <nav aria-label="Ruta" className="wrap py-5 text-sm text-mute">
        <Link href="/tienda" className="link hover:text-chalk">
          Tienda
        </Link>
        {cat && (
          <>
            {" / "}
            <Link href={`/tienda?categoria=${cat.id}`} className="link hover:text-chalk">
              {cat.label}
            </Link>
          </>
        )}
        {" / "}
        <span className="text-chalk-2">{product.name}</span>
      </nav>

      <ProductBuy
        product={{
          id: product.id,
          slug: product.slug,
          name: product.name,
          subtitle: product.subtitle,
          description: product.description,
          line: product.line,
          price: product.price,
          compareAt: product.compareAt,
          model: product.model,
          config: product.config as Record<string, unknown>,
          colorName: product.colorName,
          features: product.features,
          isNew: product.isNew,
        }}
        variants={variants.map((v) => ({ id: v.id, size: v.size, stock: v.stock }))}
        siblings={siblings}
        favorite={!!fav}
        logged={!!session}
        rating={{ avg, count: product.reviews.length }}
      />

      <Reviews
        productId={product.id}
        reviews={product.reviews.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, name: r.user.name.split(" ")[0], date: r.createdAt.toISOString() }))}
        canReview={!!bought}
        logged={!!session}
      />

      {related.length > 0 && (
        <section className="wrap py-20" aria-labelledby="rel-title">
          <h2 id="rel-title" className="display text-[2.3rem] sm:text-5xl">
            También para tu maletín
          </h2>
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
