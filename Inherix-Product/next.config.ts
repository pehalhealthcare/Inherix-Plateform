import type { NextConfig } from "next";

const backendUrl = process.env.API_BASE_URL || "http://localhost:8080/api/v1";
const backendHost = backendUrl.replace(/\/api\/v1\/?$/, "");

const nextConfig: NextConfig = {
  ...(process.env.OUTPUT_STANDALONE === "true" ? { output: "standalone" } : {}),
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendHost}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
