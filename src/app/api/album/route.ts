import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fail, ok, parse } from "@/lib/api";
import { randomCode } from "@/lib/coupons";
import { ALBUM_PAGES, STICKERS } from "@/data/album";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return fail("Ingresa a tu cuenta.", 401);
  const p = await parse(req, z.object({ page: z.string() }));
  if ("res" in p) return p.res;
  const page = ALBUM_PAGES.find((x) => x.id === p.data.page);
  if (!page) return fail("Página inválida.");
  const needed = STICKERS.filter((x) => x.page === page.id).map((x) => x.code);
  const have = await prisma.sticker.count({ where: { userId: s.uid, code: { in: needed } } });
  if (have < needed.length) return fail(`Te faltan ${needed.length - have} cromos de esta página.`, 403);
  const source = `album-${page.id}`;
  const already = await prisma.coupon.findFirst({ where: { userId: s.uid, source } });
  if (already) return ok({ code: already.code, percent: already.percent, again: true });
  const code = randomCode("ALBUM");
  await prisma.coupon.create({ data: { code, percent: page.reward, maxUses: 1, userId: s.uid, source } });
  return ok({ code, percent: page.reward });
}
