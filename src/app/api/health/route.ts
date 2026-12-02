import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Estado del servidor y de la base de datos (sin datos sensibles) */
export async function GET() {
  const started = Date.now();
  try {
    const products = await prisma.product.count();
    return Response.json({ ok: true, db: "conectada", products, ms: Date.now() - started });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // nunca devolvemos la contraseña aunque aparezca en el mensaje
    const safe = msg.replace(/postgres(ql)?:\/\/[^\s"']+/g, "postgresql://***").slice(0, 600);
    return Response.json({ ok: false, db: "error", error: safe }, { status: 500 });
  }
}
