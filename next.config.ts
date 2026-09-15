import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [{ source: "/orcamentos", destination: "/planeamento?vista=acompanhar", permanent: true }];
  },
};

export default nextConfig;
