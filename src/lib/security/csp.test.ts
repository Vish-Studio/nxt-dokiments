import { describe, expect, it } from "vitest";

import { buildContentSecurityPolicy } from "./csp";

const none = { clarityProjectId: "", measurementId: "", metaPixelId: "" };

/** One directive's sources, split out of the header value. */
const directive = (policy: string, name: string): string[] =>
  policy
    .split("; ")
    .find((entry) => entry.startsWith(`${name} `))
    ?.split(" ")
    .slice(1) ?? [];

describe("buildContentSecurityPolicy", () => {
  it("allows only the app's own origin when no tracker is configured", () => {
    const policy = buildContentSecurityPolicy({ analytics: none });

    expect(policy).not.toMatch(/https?:/);
    expect(directive(policy, "script-src")).toEqual([
      "'self'",
      "'unsafe-inline'",
    ]);
    expect(directive(policy, "connect-src")).toEqual(["'self'"]);
  });

  it("allows each tracker's hosts only when its ID is set", () => {
    const analytics = buildContentSecurityPolicy({
      analytics: { ...none, measurementId: "G-ABC" },
    });
    const clarity = buildContentSecurityPolicy({
      analytics: { ...none, clarityProjectId: "abc123" },
    });
    const meta = buildContentSecurityPolicy({
      analytics: { ...none, metaPixelId: "123456" },
    });

    expect(directive(analytics, "script-src")).toContain(
      "https://www.googletagmanager.com",
    );
    expect(analytics).not.toMatch(/clarity|facebook/);

    expect(directive(clarity, "script-src")).toContain(
      "https://www.clarity.ms",
    );
    expect(clarity).not.toMatch(/googletagmanager|facebook/);

    expect(directive(meta, "script-src")).toContain(
      "https://connect.facebook.net",
    );
    expect(meta).not.toMatch(/googletagmanager|clarity/);
  });

  it("allows all three together without repeating a source", () => {
    const policy = buildContentSecurityPolicy({
      analytics: {
        clarityProjectId: "c",
        measurementId: "G-A",
        metaPixelId: "1",
      },
    });
    const connect = directive(policy, "connect-src");

    expect(new Set(connect).size).toBe(connect.length);
    expect(connect).toEqual(
      expect.arrayContaining([
        "https://www.google-analytics.com",
        "https://c.bing.com",
        "https://www.facebook.com",
      ]),
    );
  });

  it("allows eval only in development", () => {
    expect(
      directive(
        buildContentSecurityPolicy({ analytics: none, isDevelopment: true }),
        "script-src",
      ),
    ).toContain("'unsafe-eval'");
    expect(
      directive(buildContentSecurityPolicy({ analytics: none }), "script-src"),
    ).not.toContain("'unsafe-eval'");
  });

  it("never uses a bare wildcard, and shuts off plugins and base tag changes", () => {
    const policy = buildContentSecurityPolicy({
      analytics: {
        clarityProjectId: "c",
        measurementId: "G-A",
        metaPixelId: "1",
      },
    });

    expect(policy.split(/[ ;]+/)).not.toContain("*");
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
  });

  it("does not set frame-ancestors, which the enforced header owns", () => {
    expect(buildContentSecurityPolicy({ analytics: none })).not.toContain(
      "frame-ancestors",
    );
  });
});
