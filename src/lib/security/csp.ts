import type { AnalyticsConfig } from "../analytics/config";

/**
 * The browser-side Content Security Policy, built from what the app really loads.
 *
 * Plain TypeScript with no Next.js, server or `@/` alias imports, because
 * `next.config.ts` loads it before the app is built (like `java-api/routing.ts`).
 *
 * It is sent in report-only mode first (`Content-Security-Policy-Report-Only`):
 * the browser logs what it would block in the console and blocks nothing, so a
 * missed host cannot break a page. See `docs/content-security-policy.md` for how
 * to read the reports and when to enforce it.
 *
 * Scripts and styles allow `'unsafe-inline'` on purpose. A nonce policy forces
 * every page to render per request, turning static pages into function
 * invocations, and Next.js and the analytics bootstrap both inject inline code.
 * That makes the policy weaker against an injected inline script, but it still
 * blocks scripts and requests to any origin not listed here.
 */

/** Options for {@link buildContentSecurityPolicy}. */
export type ContentSecurityPolicyOptions = {
  /** Which analytics products are configured, so only their hosts are allowed. */
  analytics: Pick<
    AnalyticsConfig,
    "clarityProjectId" | "measurementId" | "metaPixelId"
  >;
  /** Development also needs `'unsafe-eval'`, which React uses for debugging. */
  isDevelopment?: boolean;
};

/** Hosts Google Analytics (gtag.js) loads from and reports to. */
const GOOGLE_ANALYTICS = {
  connect: [
    "https://www.google-analytics.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://www.googletagmanager.com",
  ],
  img: ["https://www.google-analytics.com", "https://www.googletagmanager.com"],
  script: ["https://www.googletagmanager.com"],
};

/** Hosts Microsoft Clarity loads from and reports to. */
const CLARITY = {
  connect: ["https://*.clarity.ms", "https://c.bing.com"],
  img: ["https://*.clarity.ms", "https://c.bing.com"],
  script: ["https://www.clarity.ms", "https://scripts.clarity.ms"],
};

/** Hosts the Meta Pixel loads from and reports to. */
const META_PIXEL = {
  connect: ["https://www.facebook.com", "https://connect.facebook.net"],
  img: ["https://www.facebook.com"],
  script: ["https://connect.facebook.net"],
};

type Directives = Record<string, string[]>;

/**
 * Builds the policy as one header value.
 *
 * A tracker's hosts are included only when its ID is configured, so an unused
 * tracker stays blocked. No directive uses a bare `*`; the few wildcards are
 * subdomains of one tracker's own domain, which those products need.
 *
 * @example
 * buildContentSecurityPolicy({
 *   analytics: { clarityProjectId: "", measurementId: "G-ABC", metaPixelId: "" },
 * });
 * // "default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com; ..."
 */
export const buildContentSecurityPolicy = ({
  analytics,
  isDevelopment = false,
}: ContentSecurityPolicyOptions): string => {
  const trackers = [
    analytics.measurementId ? GOOGLE_ANALYTICS : null,
    analytics.clarityProjectId ? CLARITY : null,
    analytics.metaPixelId ? META_PIXEL : null,
  ].filter((tracker) => tracker !== null);

  const directives: Directives = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDevelopment ? ["'unsafe-eval'"] : []),
      ...trackers.flatMap((tracker) => tracker.script),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      ...trackers.flatMap((tracker) => tracker.img),
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...trackers.flatMap((tracker) => tracker.connect),
    ],
    "frame-src": ["'self'"],
    "media-src": ["'self'", "blob:", "data:"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
  };

  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${[...new Set(sources)].join(" ")}`)
    .join("; ");
};
