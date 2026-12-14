import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep the dev-only Next.js badge away from the left bar's profile link.
  devIndicators: { position: "bottom-right" },
};

export default nextConfig;
