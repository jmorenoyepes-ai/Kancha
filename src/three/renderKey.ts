// Clave estable de un render: el mismo producto con la misma configuración siempre da el mismo nombre de archivo.
// Se usa para servir imágenes pre-renderizadas desde /public/renders/<clave>.webp

export const RENDER_VERSION = "r2"; // súbela cuando cambie cómo se dibujan los modelos y vuelve a generar las imágenes

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v as object)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${k}:${stable((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v);
}

/** FNV-1a de 32 bits en hexadecimal (rápido y determinista en navegador y Node) */
function fnv1a(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function renderKey(model: string, config: unknown, rotation?: [number, number, number] | null) {
  return `${model}-${fnv1a(RENDER_VERSION + model + stable(config) + stable(rotation ?? null))}`;
}

export const renderUrl = (key: string) => `/renders/${key}.webp`;
