// Esqueleto de la ficha de producto: visor a la izquierda, compra a la derecha
export default function Loading() {
  return (
    <div className="wrap grid gap-10 pt-[calc(var(--nav-h)+32px)] lg:grid-cols-[1.2fr_1fr]" role="status" aria-label="Cargando el producto">
      <div className="skeleton aspect-square rounded-[32px]" />
      <div className="space-y-4 pt-4">
        <div className="skeleton h-4 w-28 rounded-full" />
        <div className="skeleton h-14 w-4/5 rounded-2xl" />
        <div className="skeleton h-8 w-40 rounded-xl" />
        <div className="grid grid-cols-5 gap-2 pt-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton h-12 rounded-xl" />
          ))}
        </div>
        <div className="skeleton mt-6 h-12 rounded-full" />
      </div>
    </div>
  );
}
