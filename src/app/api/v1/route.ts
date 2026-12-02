import { json, originOf, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

// Índice de la API: qué hay disponible (útil para quien arme la app)
export function GET(req: Request) {
  const o = originOf(req) + "/api";
  return json({
    name: "KANCHA API",
    version: "1.0",
    auth: "POST /v1/auth/token con { email, password } → { token }. Luego envía Authorization: Bearer <token>.",
    endpoints: {
      catalogo: `${o}/v1/products?category=&sport=&q=&limit=&offset=`,
      producto: `${o}/v1/products/{slug}`,
      categorias: `${o}/v1/categories`,
      token: `${o}/v1/auth/token`,
      cuenta: `${o}/v1/me`,
      juegos: `${o}/v1/games`,
      partida: `${o}/games (POST { action: "start", game } y luego { action: "finish", token, score })`,
      app: `${o}/v1/app`,
      favoritos: `${o}/favorites`,
      checkout: `${o}/checkout`,
    },
  });
}
