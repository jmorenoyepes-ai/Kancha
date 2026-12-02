import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // standalone solo para la imagen de Docker; Vercel usa su propio formato
  output: process.env.STANDALONE === "1" ? "standalone" : undefined,
  reactStrictMode: true,
  transpilePackages: ["three"],
  // Prisma corre fuera del bundle y su motor nativo se incluye en cada función del servidor
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  outputFileTracingIncludes: {
    "/**": ["./node_modules/.prisma/client/**/*", "./node_modules/@prisma/client/**/*"],
  },
};

export default nextConfig;
