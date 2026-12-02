import { CATEGORIES, LINES, SPORTS } from "@/data/catalog";
import { json, preflight } from "@/lib/apiv1";

export const OPTIONS = preflight;

export function GET() {
  return json({ categories: CATEGORIES, sports: SPORTS, lines: LINES }, 200, "public, s-maxage=3600");
}
