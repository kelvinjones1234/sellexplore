// next.config.ts (or next.config.mjs)
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // CRITICAL: Tells Next to bundle exactly what is needed for Docker
  experimental: {
    useCache: true,
    // Work around Next.js 16 dev debug-channel reload loop in Firefox when SSR streams
    // report navigation transferSize === 0 before response completion.
    reactDebugChannel: false,
  },

  // @react-pdf/renderer embeds its fonts at build time, so there is no runtime
  // font discovery to strip — unlike pdfkit. Keep it external to avoid bundling
  // its node runtime helpers and keep the renderer as a plain node module.
  serverExternalPackages: ["@react-pdf/renderer"],

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      // ✅ you can add more domains like this
      {
        protocol: "https",
        hostname: "**.r2.dev",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/media/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "8000",
        pathname: "/media/**",
      },
    ],
  },
};

export default nextConfig;