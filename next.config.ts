import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* your existing config options here */

  experimental: {
    serverActions: true,
  },
};

export default nextConfig;
