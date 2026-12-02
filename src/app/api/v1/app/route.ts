import { json, originOf, preflight } from "@/lib/apiv1";
import { getApk } from "@/lib/apk";

export const OPTIONS = preflight;

// Datos de la app móvil: versión publicada y enlace de descarga del APK (último release de GitHub).
export async function GET(req: Request) {
  const origin = originOf(req);
  const apk = await getApk();
  return json({
    name: "KANCHA",
    android: {
      version: apk.version,
      minVersion: apk.minVersion,
      download: apk.url,
      available: !!apk.url,
    },
    page: `${origin}/app`,
  });
}
