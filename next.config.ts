import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

import packageJson from "./package.json" with { type: "json" };
import { analyticsConfig } from "./src/lib/analytics/config";
import { javaApiRewrites } from "./src/lib/java-api/routing";
import { buildContentSecurityPolicy } from "./src/lib/security/csp";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.100.*"],
  env: {
    // Inlined into the client bundle at build time so the signed-in sidebar can
    // display the running app version without shipping the whole package.json.
    APP_VERSION: packageJson.version,
  },
  // The first rules add security headers to every route. Admin pages and the
  // admin API also carry personal data, so they must never be stored by a
  // browser or shared cache. The frame rules use SAMEORIGIN, not DENY, so the
  // app's own previews keep working.
  async headers() {
    return [
      {
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          // Report-only for now: the browser logs what it would block and
          // blocks nothing. See docs/content-security-policy.md.
          {
            key: "Content-Security-Policy-Report-Only",
            value: buildContentSecurityPolicy({
              analytics: analyticsConfig,
              isDevelopment: process.env.NODE_ENV === "development",
            }),
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
        source: "/:path*",
      },
      {
        headers: [{ key: "Cache-Control", value: "no-store" }],
        source: "/api/admin/:path*",
      },
      {
        headers: [{ key: "Cache-Control", value: "no-store" }],
        source: "/admin/:path*",
      },
      // Vercel's own *.vercel.app address serves the same site. Keep it out of
      // search results so it never competes with www.dokiments.com (its pages
      // already point their canonical there).
      {
        has: [{ type: "host", value: "(?<host>.*)\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
        source: "/:path*",
      },
    ];
  },
  // Forwards /api/* to the Java API when API_ORIGIN is set, for flagged
  // browsers only unless JAVA_API_FOR_EVERYONE is "true". Read at build time,
  // so changing either needs a new deployment. See src/lib/java-api/routing.ts.
  // `afterFiles` serves the TinaCMS editor, a static app in `public/cms`, at
  // `/cms`.
  rewrites: async () => ({
    ...javaApiRewrites(process.env),
    afterFiles: [{ destination: "/cms/index.html", source: "/cms" }],
  }),
  images: {
    remotePatterns: [
      {
        hostname: "images.unsplash.com",
        pathname: "/photo-1752137666154-34d38ba92dd7/**",
        protocol: "https",
      },
      {
        hostname: "images.unsplash.com",
        pathname: "/photo-1516321318423-f06f85e504b3/**",
        protocol: "https",
      },
      {
        hostname: "images.unsplash.com",
        pathname: "/photo-1455390582262-044cdead277a/**",
        protocol: "https",
      },
    ],
  },
};

export default withSerwist(nextConfig);
