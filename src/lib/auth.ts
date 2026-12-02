import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./prisma";

const COOKIE = "kancha_session";

/** En producción el secreto es obligatorio: sin él, nadie podría confiar en las sesiones */
function rawSecret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) {
    if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build")
      throw new Error("AUTH_SECRET falta o es muy corto (mínimo 16 caracteres). Configúralo en las variables de entorno.");
    return "dev-secret-kancha-solo-para-desarrollo";
  }
  return s;
}
const secret = () => new TextEncoder().encode(rawSecret());

export type Session = { uid: string; role: "CUSTOMER" | "ADMIN"; name: string };

/** Token de sesión (el mismo JWT de la cookie): la app móvil lo manda como "Authorization: Bearer <token>" */
export function signSessionToken(s: Session) {
  return new SignJWT(s).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(secret());
}

export async function createSession(s: Session) {
  const token = await signSessionToken(s);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // actívalo (COOKIE_SECURE=1) cuando la web corra detrás de HTTPS
    secure: process.env.COOKIE_SECURE === "1",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Abre la sesión web con un token emitido antes (la app lo pasa al abrir un juego embebido). Devuelve false si no es válido. */
export async function sessionFromToken(token: string) {
  try {
    await jwtVerify(token, secret());
  } catch {
    return false;
  }
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return true;
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Sesión leída del JWT (rápido, sin base de datos). Úsala para mostrar la interfaz. */
export async function getSession(): Promise<Session | null> {
  // la web usa la cookie; la app móvil, el encabezado Authorization
  const bearer = (await headers()).get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const token = bearer ?? (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { uid: payload.uid as string, role: payload.role as Session["role"], name: payload.name as string };
  } catch {
    return null;
  }
}

export async function getUser() {
  const s = await getSession();
  if (!s) return null;
  return prisma.user.findUnique({
    where: { id: s.uid },
    select: { id: true, email: true, name: true, role: true, phone: true, city: true, createdAt: true },
  });
}

/**
 * Para permisos de administrador el rol se lee SIEMPRE de la base de datos:
 * si a alguien le quitan el rol, su JWT viejo deja de servir para el admin.
 */
export async function getAdmin() {
  const s = await getSession();
  if (!s) return null;
  const user = await prisma.user.findUnique({ where: { id: s.uid }, select: { id: true, name: true, role: true } });
  return user?.role === "ADMIN" ? user : null;
}

// ── Enlaces firmados para consultar un pedido sin cuenta ──
export function orderToken(number: string, email: string) {
  return createHmac("sha256", rawSecret()).update(`pedido:${number}:${email.toLowerCase()}`).digest("base64url").slice(0, 32);
}

export function checkOrderToken(number: string, email: string, token: string | undefined) {
  if (!token) return false;
  const a = Buffer.from(orderToken(number, email));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
