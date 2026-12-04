import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

// File types served from the media library at the site root, e.g. /products/images/a.webp
const MEDIA_EXTENSIONS = "jpg|jpeg|png|webp|gif|avif|mp4|webm|mov|mp3|pdf";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  // A Node.js server (not a static export): `npm run build` leaves a self-contained .next/standalone
  output: "standalone",
  outputFileTracingRoot: __dirname,
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "@prisma/adapter-mariadb", "mariadb"],
  images: {
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    serverActions: {
      // rich text bodies; file uploads go through POST /api/admins/media instead
      bodySizeLimit: "4mb",
    },
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      // only reached when no page, route or public/ file matches
      fallback: [
        {
          source: `/:path((?!_next/|api/|admins/)[^?#]+\\.(?:${MEDIA_EXTENSIONS}))`,
          destination: "/api/files/:path",
        },
      ],
    };
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/admins/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
