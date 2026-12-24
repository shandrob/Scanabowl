import type { NextConfig } from "next";

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: csp },
  // camera is needed for the barcode scanner; nothing else is used
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
];

const allowedDevOrigins =
  process.env.DEV_ALLOWED_ORIGINS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean) ?? ["localhost", "127.0.0.1"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins,
  // blog posts are read from disk at run time (scheduled posts appear without a rebuild)
  outputFileTracingIncludes: {
    "/*": ["./content/**/*"],
    "/api/badge/[slug]": ["./lib/badges/assets/**/*"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // the food index changes only when the site is rebuilt
      { source: "/data/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }] },
      { source: "/products/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/blog-images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      {
        source: "/badges/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:lang(nl|en|de|fr)/foods/brand/sm-lke",
        destination: "/:lang/foods/brand/smolke",
        permanent: true,
      },
      {
        source: "/:lang(nl|en|de|fr)/foods/sm-lke-:rest",
        destination: "/:lang/foods/smolke-:rest",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
