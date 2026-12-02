import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import ProductImage from "@/components/ProductImage";
import { GAME_ART } from "@/data/showcase";
import { GAMES } from "@/lib/games";
import { IconArrow } from "@/components/icons";

export const metadata = {
  title: "App KANCHA para Android",
  description: "Juega Racha de penaltis y El muro en el celular, gana cupones y compra con tu cuenta KANCHA. Descarga el APK escaneando el código.",
};

// El enlace del APK se configura con NEXT_PUBLIC_APK_URL (p. ej. el release de GitHub) cuando exista el primer build.
// Mientras tanto el QR abre esta misma página en el celular.
export default async function AppPage() {
  const apk = process.env.NEXT_PUBLIC_APK_URL || null;
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const target = apk ?? `${origin}/app`;
  const qr = await QRCode.toString(target, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#07100bff", light: "#00000000" } });

  return (
    <section className="relative flex min-h-svh items-center overflow-hidden pb-16 pt-[calc(var(--nav-h)+48px)]" aria-labelledby="app-title">
      <div aria-hidden className="pitch-lines absolute inset-0 opacity-30" />
      <div className="wrap relative grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="eyebrow">App para Android · {apk ? "Descarga directa" : "Primera versión en camino"}</p>
          <h1 data-split id="app-title" className="display mt-4 text-[clamp(2.6rem,6.4vw,6rem)]">
            Los dos juegos de KANCHA en tu celular
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg text-chalk-2">
            Cobra penaltis o ataja en El muro con el dedo. Los cupones que ganes quedan en tu cuenta y los usas en la app o en la web.
          </p>
          <ul className="mt-8 grid max-w-[34rem] gap-3 text-chalk">
            {(Object.keys(GAMES) as (keyof typeof GAMES)[]).map((k) => (
              <li key={k} className="flex items-baseline gap-3 border-b border-line pb-3">
                <span className="display text-2xl text-gold">{GAMES[k].percent}%</span>
                <span>
                  {GAMES[k].title}: {GAMES[k].goal} {GAMES[k].unit}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-9 flex flex-wrap gap-3">
            {apk ? (
              <a href={apk} className="btn btn-primary" download>
                Descargar el APK <IconArrow size={18} />
              </a>
            ) : (
              <Link href="/juegos" className="btn btn-primary">
                Jugar en la web <IconArrow size={18} />
              </Link>
            )}
            <Link href="/tienda" className="btn btn-ghost">
              Ver la tienda
            </Link>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-[460px] flex-col items-center justify-center gap-5 sm:flex-row sm:items-end">
          {/* celular con la pantalla del juego */}
          <div className="relative w-[230px] shrink-0 rounded-[38px] border border-line bg-night p-2.5 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)] sm:w-[250px]">
            <div className="overflow-hidden rounded-[30px] bg-[radial-gradient(120%_80%_at_50%_30%,#1d4a2c_0%,#07100b_75%)]">
              <div className="flex items-center justify-between px-5 pt-5 text-[11px] font-semibold text-chalk-2">
                <span className="display text-base tracking-wide text-chalk">KANCHA</span>
                <span>3 / 5</span>
              </div>
              <ProductImage model={GAME_ART.penaltis.model} config={GAME_ART.penaltis.config as Record<string, unknown>} alt="Balón del juego Racha de penaltis" className="mx-auto mt-6 aspect-square w-[78%]" />
              <div className="px-5 pb-6 pt-4">
                <p className="display text-2xl leading-none">{GAMES.penaltis.title}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full w-3/5 rounded-full bg-gold" />
                </div>
                <div className="mt-5 rounded-full bg-chalk py-2.5 text-center text-sm font-bold uppercase tracking-wider text-night">Patear</div>
              </div>
            </div>
          </div>
          {/* código para escanear desde el computador */}
          <div className="w-[220px] shrink-0 rounded-[24px] bg-chalk p-4 text-night sm:mb-6 sm:w-[190px]">
            <div className="aspect-square w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} role="img" aria-label={apk ? "Código QR para descargar el APK de KANCHA" : "Código QR para abrir esta página en el celular"} />
            <p className="mt-3 text-sm font-semibold leading-snug"><span className="sm:hidden">{apk ? "Compártelo: otro celular lo escanea y descarga el APK" : "Compártelo: otro celular lo escanea y abre esta página"}</span>
              <span className="hidden sm:inline">{apk ? "Escanéalo y descarga el APK" : "Escanéalo para abrir esta página en el celular"}</span></p>
          </div>
        </div>
      </div>
    </section>
  );
}
