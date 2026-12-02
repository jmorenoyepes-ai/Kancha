import Script from "next/script";
import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Instrument_Serif, Manrope } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import { getSession } from "@/lib/auth";

const display = Big_Shoulders({ subsets: ["latin"], variable: "--nf-display", weight: ["600", "700", "800", "900"] });
const serif = Instrument_Serif({ subsets: ["latin"], variable: "--nf-serif", weight: "400", style: ["normal", "italic"] });
const sans = Manrope({ subsets: ["latin"], variable: "--nf-sans" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://kancha-iota.vercel.app"),
  title: { default: "KANCHA · Tienda de fútbol en Colombia", template: "%s · KANCHA" },
  description:
    "Camisetas, guayos, balones y guantes de arquero de marca propia. Personaliza tu camiseta en 3D y recíbela en toda Colombia.",
  openGraph: {
    title: "KANCHA · Tienda de fútbol en Colombia",
    description: "Camisetas, guayos, balones y guantes. Personaliza tu camiseta en 3D.",
    locale: "es_CO",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#07100b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  return (
    <html lang="es-CO" className={`${display.variable} ${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        {/* activa la coreografía de entrada antes de pintar (si no se pidió reducir movimiento);
            si el director no monta en 4 s, se quita y todo queda visible */}
        <Script
          id="motion-flag"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){var h=document.documentElement;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;h.classList.add("motion");setTimeout(function(){if(!h.classList.contains("motion-on"))h.classList.remove("motion")},4000)})()`,
          }}
        />
      </head>
      <body className="grain min-h-dvh">
        <a href="#main" className="skip-link">
          Saltar al contenido
        </a>
        <Providers>
          <Nav session={session ? { name: session.name, role: session.role } : null} />
          <main id="main">{children}</main>
          <Footer />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
