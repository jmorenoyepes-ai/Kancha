import type { Metadata } from "next";
import JerseyEmbed from "./JerseyEmbed";

export const metadata: Metadata = { title: "Camiseta 3D", robots: { index: false } };

/** Visor 3D de la camiseta para el personalizador de la app móvil (se abre dentro de la app vía /api/v1/embed) */
export default function Page() {
  return <JerseyEmbed />;
}
