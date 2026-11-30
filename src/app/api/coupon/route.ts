import { z } from "zod";
import { getSession } from "@/lib/auth";
import { checkCoupon } from "@/lib/coupons";
import { fail, ok, parse } from "@/lib/api";

export async function POST(req: Request) {
  const p = await parse(req, z.object({ code: z.string(), subtotal: z.number().int().min(0) }));
  if ("res" in p) return p.res;
  const s = await getSession();
  const r = await checkCoupon(p.data.code, p.data.subtotal, s?.uid);
  return r.ok ? ok(r) : fail(r.error, 422);
}
