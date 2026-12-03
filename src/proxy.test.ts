import { sealData } from "iron-session";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.SESSION_SECRET = "a-test-secret-that-is-at-least-32-characters";
});

import { SESSION_EXPIRY_COOKIE } from "@/lib/auth/session-expiry";
import { JAVA_API_COOKIE } from "@/lib/java-api/routing";
import { sessionOptions } from "@/lib/session";

import { proxy } from "./proxy";

const javaApi = "https://dokiments-api-abc.a.run.app";

const run = (path: string, cookies: Record<string, string>) =>
  proxy(
    new NextRequest(`https://dokiments.com${path}`, {
      headers: {
        cookie: Object.entries(cookies)
          .map(([name, value]) => `${name}=${value}`)
          .join("; "),
      },
    }),
    // The proxy doesn't use the event.
    {} as never,
  );

const passesThrough = (response: Response | null | undefined | void) =>
  response?.headers.get("x-middleware-next") === "1";

/** A session as the Java API sets it: an opaque ID and a readable expiry. */
const javaSession = (expiresInMs: number) => ({
  [sessionOptions.cookieName]: "a-java-api-session-id",
  [SESSION_EXPIRY_COOKIE]: String(Date.now() + expiresInMs),
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy, with this app's own sessions", () => {
  it("lets a sealed session reach a protected page", async () => {
    const sealed = await sealData(
      {
        absoluteExpiresAt: Date.now() + 3_600_000,
        user: { uid: "alice-uid" },
      },
      { password: sessionOptions.password, ttl: 3600 },
    );

    const response = await run("/dashboard", {
      [sessionOptions.cookieName]: sealed,
    });

    expect(passesThrough(response)).toBe(true);
  });

  it("doesn't take a Java API session for its own while routing is off", async () => {
    const response = await run("/dashboard", {
      ...javaSession(3_600_000),
      [JAVA_API_COOKIE]: "on",
    });

    expect(response?.headers.get("location")).toBe(
      "https://dokiments.com/sign-in?next=%2Fdashboard",
    );
  });
});

describe("proxy, for requests served by the Java API", () => {
  it("lets a flagged browser with a Java API session reach a protected page", async () => {
    vi.stubEnv("API_ORIGIN", javaApi);

    const response = await run("/dashboard", {
      ...javaSession(3_600_000),
      [JAVA_API_COOKIE]: "on",
    });

    expect(passesThrough(response)).toBe(true);
  });

  it("sends a flagged browser without a session to sign in", async () => {
    vi.stubEnv("API_ORIGIN", javaApi);

    const response = await run("/my-documents", { [JAVA_API_COOKIE]: "on" });

    expect(response?.headers.get("location")).toBe(
      "https://dokiments.com/sign-in?next=%2Fmy-documents",
    );
  });

  it("says an expired session has expired and clears both cookies", async () => {
    vi.stubEnv("API_ORIGIN", javaApi);

    const response = await run("/dashboard", {
      ...javaSession(-1),
      [JAVA_API_COOKIE]: "on",
    });

    expect(response?.headers.get("location")).toBe(
      "https://dokiments.com/sign-in?expired=1&next=%2Fdashboard",
    );
    const cleared = response?.headers.getSetCookie().join("\n") ?? "";
    expect(cleared).toContain(`${sessionOptions.cookieName}=;`);
    expect(cleared).toContain(`${SESSION_EXPIRY_COOKIE}=;`);
  });

  it("sends a signed-in flagged browser from sign-in to the dashboard", async () => {
    vi.stubEnv("API_ORIGIN", javaApi);

    const response = await run("/sign-in", {
      ...javaSession(3_600_000),
      [JAVA_API_COOKIE]: "on",
    });

    expect(response?.headers.get("location")).toBe(
      "https://dokiments.com/dashboard",
    );
  });

  it("applies to every browser once JAVA_API_FOR_EVERYONE is true", async () => {
    vi.stubEnv("API_ORIGIN", javaApi);
    vi.stubEnv("JAVA_API_FOR_EVERYONE", "true");

    const response = await run("/dashboard", javaSession(3_600_000));

    expect(passesThrough(response)).toBe(true);
  });
});
