import { json, originOf, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

// Datos de la app móvil: versión publicada y enlace de descarga del APK.
// Se configuran con variables de entorno cuando exista el primer APK (p. ej. un release de GitHub).
export function GET(req: Request) {
  const origin = originOf(req);
  const apk = process.env.NEXT_PUBLIC_APK_URL || null;
  return json({
    name: "KANCHA",
    android: {
      version: process.env.APK_VERSION || null,
      minVersion: process.env.APK_MIN_VERSION || null,
      download: apk,
      available: !!apk,
    },
    page: `${origin}/app`,
  });
}
