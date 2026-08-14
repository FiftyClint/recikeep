import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Replit serves the app behind a proxy on a *.replit.dev host; allow it
  // through in dev so the HMR websocket and server actions accept the origin.
  allowedDevOrigins: ["*.replit.dev", "*.repl.co"],
  experimental: {
    serverActions: {
      // Recipe screenshots are downscaled client-side but still land ~1MB.
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
