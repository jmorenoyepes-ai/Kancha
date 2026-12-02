// Dónde está el APK de la app móvil.
// Por defecto se toma el último release del repositorio kancha-app en GitHub (lo publica GitHub Actions),
// así cada versión nueva aparece sola. APK_URL / APK_VERSION en el entorno tienen prioridad si se definen.

const REPO = "jmorenoyepes-ai/kancha-app";

export type ApkInfo = { url: string | null; version: string | null; minVersion: string | null };

export async function getApk(): Promise<ApkInfo> {
  const minVersion = process.env.APK_MIN_VERSION || null;
  if (process.env.APK_URL) return { url: process.env.APK_URL, version: process.env.APK_VERSION || null, minVersion };
  try {
    // se guarda en caché 10 minutos para no consultar GitHub en cada visita
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { accept: "application/vnd.github+json" },
      next: { revalidate: 600 },
    });
    if (!r.ok) return { url: null, version: null, minVersion };
    const rel = (await r.json()) as { tag_name?: string; assets?: { name: string; browser_download_url: string }[] };
    const asset = rel.assets?.find((a) => a.name.endsWith(".apk"));
    return { url: asset?.browser_download_url ?? null, version: rel.tag_name?.replace(/^v/, "") ?? null, minVersion };
  } catch {
    return { url: null, version: null, minVersion };
  }
}
