// POST con JSON que nunca lanza excepción: si no hay red o el servidor responde algo que no es JSON,
// devuelve ok = false con un mensaje claro para mostrar al usuario.
export type JsonResult<T = Record<string, unknown>> = { ok: boolean; status: number; data: T & { error?: string; fields?: Record<string, string> } };

export async function postJSON<T = Record<string, any>>(url: string, body: unknown): Promise<JsonResult<T>> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({ error: "El servidor respondió algo inesperado. Inténtalo de nuevo." }));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "No hay conexión. Revisa tu internet e inténtalo de nuevo." } as JsonResult<T>["data"] };
  }
}
