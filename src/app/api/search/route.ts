import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return ok({ items: [] });
  const words = q.split(/\s+/).slice(0, 4);
  const items = await prisma.product.findMany({
    where: {
      active: true,
      AND: words.map((w) => ({
        OR: [
          { name: { contains: w, mode: "insensitive" as const } },
          { subtitle: { contains: w, mode: "insensitive" as const } },
          { line: { contains: w, mode: "insensitive" as const } },
          { colorName: { contains: w, mode: "insensitive" as const } },
          { tags: { has: w.toLowerCase() } },
        ],
      })),
    },
    take: 8,
    select: { slug: true, name: true, subtitle: true, price: true, model: true, config: true, colorName: true },
  });
  return ok({ items });
}
