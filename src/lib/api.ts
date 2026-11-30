import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";

export const ok = (data: unknown = { ok: true }, status = 200) => NextResponse.json(data, { status });
export const fail = (error: string, status = 400, fields?: Record<string, string>) =>
  NextResponse.json({ error, fields }, { status });

export async function parse<T extends z.ZodType>(req: Request, schema: T): Promise<{ data: z.infer<T> } | { res: NextResponse }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { res: fail("Solicitud inválida.") };
  }
  const r = schema.safeParse(body);
  if (!r.success) {
    const fields: Record<string, string> = {};
    for (const issue of r.error.issues) {
      const k = issue.path.join(".");
      if (!fields[k]) fields[k] = issue.message;
    }
    return { res: fail("Revisa los campos marcados.", 422, fields) };
  }
  return { data: r.data };
}

export const emailSchema = z.string().trim().toLowerCase().email("Escribe un correo válido.");
