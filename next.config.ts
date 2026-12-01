import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // standalone solo para la imagen de Docker; Vercel usa su propio formato
  output: process.env.STANDALONE === "1" ? "standalone" : undefined,
  reactStrictMode: true,
  transpilePackages: ["three"],
};

export default nextConfig;
