import { CATALOG } from "@/data/catalog";
import ProductImage from "@/components/ProductImage";

export const metadata = { title: "Modelos (dev)", robots: { index: false } };

export default function Page() {
  return (
    <div className="wrap grid grid-cols-6 gap-3 pt-24">
      {CATALOG.map((p) => (
        <div key={p.slug} className="rounded-xl bg-night-3 p-2">
          <ProductImage model={p.model} config={p.config} alt={p.name} eager className="aspect-square" />
          <p className="mt-1 truncate text-xs">{p.name}</p>
        </div>
      ))}
    </div>
  );
}
