import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap flex min-h-svh flex-col items-center justify-center pt-[var(--nav-h)] text-center">
      <p className="display text-[30vw] leading-none text-night-3 md:text-[18rem]">404</p>
      <h1 className="display -mt-8 text-[2.6rem] sm:text-6xl md:-mt-16">Fuera de lugar</h1>
      <p className="mt-3 max-w-md text-chalk-2">Esa página no existe o se movió. El árbitro ya levantó la bandera.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn btn-primary">
          Volver al inicio
        </Link>
        <Link href="/tienda" className="btn btn-ghost">
          Ir a la tienda
        </Link>
      </div>
    </div>
  );
}
