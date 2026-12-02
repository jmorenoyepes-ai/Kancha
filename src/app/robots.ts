import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kancha-iota.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/cuenta", "/checkout", "/pedido", "/dev"] },
    sitemap: `${BASE}/sitemap.xml`,
  };
}
