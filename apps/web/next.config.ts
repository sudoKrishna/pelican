import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@pelican/ui"],
  agentRules: false,
};

export default nextConfig;
