import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import Customizer from "@/components/customizer/Customizer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Personaliza tu camiseta en 3D",
  description: "Elige colores, patrón, cuello, nombre y número. La fabricamos en Medellín en 7 días hábiles.",
};

export default async function Page() {
  const base = await prisma.product.findUnique({ where: { slug: "camiseta-a-tu-medida" }, include: { variants: true } });
  if (!base) return <p className="wrap pt-40">El personalizador no está disponible.</p>;
  const order = ["S", "M", "L", "XL", "XXL"];
  return (
    <Suspense>
      <Customizer
        product={{ id: base.id, slug: base.slug, name: base.name, price: base.price }}
        sizes={base.variants.sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size)).map((v) => ({ size: v.size, stock: v.stock }))}
      />
    </Suspense>
  );
}
