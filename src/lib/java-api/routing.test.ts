import { describe, expect, it } from "vitest";

import {
  JAVA_API_COOKIE,
  javaApiOrigin,
  javaApiRewrites,
  javaApiSessionState,
  usesJavaApi,
} from "./routing";

const origin = "https://dokiments-api-abc.a.run.app";

describe("javaApiOrigin", () => {
  it("is off while API_ORIGIN is unset or blank", () => {
    expect(javaApiOrigin({})).toBeNull();
    expect(javaApiOrigin({ API_ORIGIN: "  " })).toBeNull();
  });

  it("drops a trailing slash", () => {
    expect(javaApiOrigin({ API_ORIGIN: `${origin}/` })).toBe(origin);
  });

  it("allows plain http only on localhost", () => {
    expect(javaApiOrigin({ API_ORIGIN: "http://localhost:8080" })).toBe(
      "http://localhost:8080",
    );
    expect(() =>
      javaApiOrigin({ API_ORIGIN: "http://api.example.com" }),
    ).toThrow("https://");
  });

  it("refuses something that isn't an origin", () => {
    expect(() => javaApiOrigin({ API_ORIGIN: "api.example.com" })).toThrow(
      "absolute URL",
    );
    expect(() => javaApiOrigin({ API_ORIGIN: `${origin}/api` })).toThrow(
      "without a path",
    );
  });
});

describe("javaApiRewrites", () => {
  it("forwards nothing while API_ORIGIN is unset", () => {
    expect(javaApiRewrites({})).toEqual({ beforeFiles: [] });
  });

  it("forwards /api/* only for browsers with the cookie", () => {
    expect(javaApiRewrites({ API_ORIGIN: origin })).toEqual({
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${origin}/api/:path*`,
          has: [{ type: "cookie", key: JAVA_API_COOKIE, value: "on" }],
        },
      ],
    });
  });

  it("forwards every request once JAVA_API_FOR_EVERYONE is true", () => {
    expect(
      javaApiRewrites({ API_ORIGIN: origin, JAVA_API_FOR_EVERYONE: "true" }),
    ).toEqual({
      beforeFiles: [
        { source: "/api/:path*", destination: `${origin}/api/:path*` },
      ],
    });
  });
});

describe("usesJavaApi", () => {
  const cookies =
    (values: Record<string, string>) =>
    (name: string): string | undefined =>
      values[name];

  it("follows the same rule as the rewrite", () => {
    const flagged = cookies({ [JAVA_API_COOKIE]: "on" });

    expect(usesJavaApi({}, flagged)).toBe(false);
    expect(usesJavaApi({ API_ORIGIN: origin }, flagged)).toBe(true);
    expect(usesJavaApi({ API_ORIGIN: origin }, cookies({}))).toBe(false);
    expect(
      usesJavaApi({ API_ORIGIN: origin }, cookies({ [JAVA_API_COOKIE]: "1" })),
    ).toBe(false);
    expect(
      usesJavaApi(
        { API_ORIGIN: origin, JAVA_API_FOR_EVERYONE: "true" },
        cookies({}),
      ),
    ).toBe(true);
  });
});

describe("javaApiSessionState", () => {
  const now = 1_800_000_000_000;

  it("is signed in with a session and an expiry still ahead", () => {
    expect(javaApiSessionState("session-id", String(now + 1), now)).toBe(
      "signedIn",
    );
  });

  it("has expired once the expiry has passed", () => {
    expect(javaApiSessionState("session-id", String(now), now)).toBe("expired");
  });

  it("is signed out without a session or a readable expiry", () => {
    expect(javaApiSessionState(undefined, String(now + 1), now)).toBe(
      "signedOut",
    );
    expect(javaApiSessionState("session-id", undefined, now)).toBe("signedOut");
    expect(javaApiSessionState("session-id", "soon", now)).toBe("signedOut");
  });
});
