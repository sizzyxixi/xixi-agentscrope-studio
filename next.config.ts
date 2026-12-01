import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.RAILWAY_BUILD === "1" ? { output: "standalone" as const } : {}),
  async redirects() {
    return [{ source: "/new-user-guide/:path*", destination: "/store-demo", permanent: false }];
  },
};

export default nextConfig;
