import type { NextConfig } from "next";

// Gate on an EXPLICIT prod signal (VERCEL_ENV/APP_ENV), NOT bare NODE_ENV:
// CI runs `next build` with NODE_ENV=production but no VERCEL_ENV, and local
// dev must keep the localhost fallback — only a real prod deploy fails loud.
if (process.env.VERCEL_ENV === "production" || process.env.APP_ENV === "production") {
  const url = process.env.NEXT_PUBLIC_API_URL?.trim();
  let host: string | undefined;
  try {
    host = url ? new URL(url).hostname.toLowerCase() : undefined;
  } catch {
    /* falls through to the throw below */
  }
  const isPublicHttps =
    !!url &&
    url.startsWith("https://") &&
    !!host &&
    host !== "localhost" &&
    !host.endsWith(".localhost") &&
    !host.endsWith(".local") &&
    host !== "127.0.0.1";
  if (!isPublicHttps) {
    throw new Error(
      `NEXT_PUBLIC_API_URL must be set to a public https:// URL for production builds (got: ${url ?? "unset"}).`,
    );
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // No other site may frame these pages (a disguised "Pay" button), guess file
  // types, or see more than our origin in a referrer.
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${dev ? "'self'" : "'none'"}; base-uri 'self'; object-src 'none'`,
          },
          { key: "X-Frame-Options", value: dev ? "SAMEORIGIN" : "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Local development serves pictures from the local database (127.0.0.1),
    // which the optimiser refuses. Production is unaffected.
    unoptimized: process.env.NODE_ENV === "development",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "xzaldrqsrvwmxntgrvgc.supabase.co",
      },
      {
        protocol: "https",
        hostname: "images.gloceries.com",
      },
    ],
  },
};

export default nextConfig;
