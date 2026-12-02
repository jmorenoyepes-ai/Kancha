import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatCOP, FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/format";

type Page = { title: string; intro: string; body: React.ReactNode };

const TALLAS_ROPA = [
  ["S", "88–94", "74–80", "165–172"],
  ["M", "95–101", "81–87", "172–178"],
  ["L", "102–108", "88–94", "178–184"],
  ["XL", "109–116", "95–102", "184–190"],
  ["XXL", "117–124", "103–110", "190–196"],
];
const TALLAS_CALZADO = [
  ["36", "23,0"], ["37", "23,7"], ["38", "24,3"], ["39", "25,0"], ["40", "25,7"], ["41", "26,3"], ["42", "27,0"], ["43", "27,7"], ["44", "28,3"],
];

const PAGES: Record<string, Page> = {
  envios: {
    title: "Envíos y entregas",
    intro: `Enviamos a todo Colombia. El envío es gratis desde ${formatCOP(FREE_SHIPPING_FROM)}; por debajo cuesta ${formatCOP(SHIPPING_FEE)}.`,
    body: (
      <>
        <h2>Tiempos de entrega</h2>
        <ul>
          <li>Bogotá, Medellín y Cali: 24 a 48 horas hábiles.</li>
          <li>Ciudades principales: 2 a 3 días hábiles.</li>
          <li>Municipios y zonas rurales: 3 a 5 días hábiles.</li>
          <li>Camisetas personalizadas: 7 días hábiles de producción más el envío.</li>
          <li>Pedidos de club: 10 días hábiles después de aprobar el diseño.</li>
        </ul>
        <h2>Seguimiento</h2>
        <p>Cuando tu pedido sale de bodega, su estado cambia a “En camino”. Puedes verlo en tu cuenta o en la página de estado del pedido.</p>
        <h2>Contra entrega</h2>
        <p>Disponible para pedidos hasta $1.000.000. Pagas en efectivo o con datáfono al mensajero.</p>
      </>
    ),
  },
  devoluciones: {
    title: "Cambios y devoluciones",
    intro: "Tienes 30 días desde que recibes el pedido para cambiar la talla o devolver un producto.",
    body: (
      <>
        <h2>Cómo hacer un cambio</h2>
        <ol>
          <li>Escríbenos desde la página de contacto con tu número de pedido.</li>
          <li>Agendamos la recogida en tu casa sin costo.</li>
          <li>Cuando recibimos el producto, enviamos la nueva talla o hacemos el reembolso en 5 días hábiles.</li>
        </ol>
        <h2>Condiciones</h2>
        <ul>
          <li>El producto debe estar sin uso, con etiquetas y en su empaque.</li>
          <li>Los guayos no deben tener marcas de uso en la suela.</li>
          <li>Las prendas personalizadas solo se cambian por defecto de fabricación.</li>
        </ul>
        <h2>Garantía</h2>
        <p>Todos los productos tienen 6 meses de garantía por defectos de fabricación.</p>
      </>
    ),
  },
  tallas: {
    title: "Guía de tallas",
    intro: "Medidas en centímetros. Si estás entre dos tallas, pide la más grande para un corte holgado o la más pequeña para un corte ajustado.",
    body: (
      <>
        <h2>Camisetas y shorts</h2>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Talla</th>
                <th>Pecho</th>
                <th>Cintura</th>
                <th>Estatura</th>
              </tr>
            </thead>
            <tbody>
              {TALLAS_ROPA.map((r) => (
                <tr key={r[0]}>
                  {r.map((c, i) => (
                    <td key={i}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Las reediciones Clásico 70 tienen un corte de época más amplio: considera una talla menos.</p>
        <h2>Guayos y tenis</h2>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Talla COL</th>
                <th>Largo del pie (cm)</th>
              </tr>
            </thead>
            <tbody>
              {TALLAS_CALZADO.map((r) => (
                <tr key={r[0]}>
                  <td>{r[0]}</td>
                  <td>{r[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>Guantes de arquero</h2>
        <p>Mide la circunferencia de la mano por los nudillos, sin el pulgar: 7 (17 cm), 8 (19 cm), 9 (21 cm), 10 (23 cm), 11 (25 cm).</p>
      </>
    ),
  },
  terminos: {
    title: "Términos y condiciones",
    intro: "KANCHA es un proyecto de demostración. Ninguna compra genera cobros ni envíos reales.",
    body: (
      <>
        <h2>Pagos</h2>
        <p>La pasarela es simulada. Los datos de tarjeta no se guardan ni se envían a ningún procesador.</p>
        <h2>Cupones</h2>
        <p>Los cupones ganados en juegos y en el álbum son personales, de un solo uso y no acumulables. Los de juegos vencen a los 7 días.</p>
        <h2>Precios</h2>
        <p>Precios en pesos colombianos con IVA incluido.</p>
      </>
    ),
  },
  privacidad: {
    title: "Privacidad",
    intro: "Usamos tus datos solo para procesar pedidos y, si lo autorizas, avisarte de lanzamientos.",
    body: (
      <>
        <h2>Qué guardamos</h2>
        <p>Nombre, correo, celular, dirección de envío, pedidos, favoritos y cromos. Las contraseñas se guardan cifradas.</p>
        <h2>Tus derechos</h2>
        <p>Puedes pedir que actualicemos o borremos tus datos desde la página de contacto.</p>
      </>
    ),
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = PAGES[(await params).slug];
  return p ? { title: p.title, description: p.intro } : {};
}

export default async function HelpPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = PAGES[slug];
  if (!p) notFound();
  return (
    <div className="wrap grid gap-12 pt-[calc(var(--nav-h)+48px)] lg:grid-cols-[240px_1fr]">
      <nav aria-label="Ayuda" className="lg:sticky lg:top-[calc(var(--nav-h)+48px)] lg:self-start">
        <p className="eyebrow">Ayuda</p>
        <ul className="mt-4 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
          {[
            ["pedido", "Estado de mi pedido"],
            ["envios", "Envíos"],
            ["devoluciones", "Cambios y devoluciones"],
            ["tallas", "Guía de tallas"],
            ["contacto", "Contacto"],
            ["terminos", "Términos"],
            ["privacidad", "Privacidad"],
          ].map(([s, l]) => (
            <li key={s}>
              <Link href={`/ayuda/${s}`} aria-current={s === slug ? "page" : undefined} className="chip lg:w-full aria-[current=page]:border-chalk aria-[current=page]:text-chalk">
                {l}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <article className="prose-kancha max-w-3xl">
        <h1 className="display text-[clamp(2.4rem,6vw,5rem)]">{p.title}</h1>
        <p className="mt-4 text-xl text-chalk-2">{p.intro}</p>
        <div className="mt-10">{p.body}</div>
      </article>
    </div>
  );
}
