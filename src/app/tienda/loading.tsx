// Esqueleto de la tienda: misma grilla que las tarjetas reales, para que nada salte al cargar
export default function Loading() {
  return (
    <div className="wrap pt-[calc(var(--nav-h)+48px)]" role="status" aria-label="Cargando la tienda">
      <div className="skeleton h-[clamp(2.4rem,7vw,6rem)] w-2/3 max-w-xl rounded-2xl" />
      <div className="mt-8 flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton h-11 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton aspect-square rounded-[26px]" />
            <div className="skeleton mt-4 h-4 w-3/4 rounded-full" />
            <div className="skeleton mt-2 h-4 w-1/3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
