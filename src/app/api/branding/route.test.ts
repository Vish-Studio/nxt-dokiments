import { sealData } from "iron-session";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
  process.env.SESSION_SECRET = "a-test-secret-that-is-at-least-32-characters";

  return { enabled: true, record: null as object | null };
});

vi.mock("@/lib/branding/feature-flag", () => ({
  get brandingEnabled() {
    return mocks.enabled;
  },
}));

import { sessionOptions } from "@/lib/session";

import { GET } from "./route";

const sessionCookie = async () => {
  const sealed = await sealData(
    {
      absoluteExpiresAt: Date.now() + 3_600_000,
      expiresAt: Date.now() + 3_600_000,
      idToken: "h.e30.s",
      refreshToken: "refresh",
      user: {
        displayName: "Owner",
        email: "owner@example.com",
        provider: "password",
        role: "free",
        uid: "owner-uid",
      },
    },
    { password: sessionOptions.password, ttl: 3600 },
  );

  return `${sessionOptions.cookieName}=${sealed}`;
};

const get = async (signedIn = true) =>
  GET(
    new Request("http://localhost/api/branding", {
      headers: signedIn ? { cookie: await sessionCookie() } : {},
    }),
    { params: Promise.resolve({}) },
  );

beforeEach(() => {
  mocks.enabled = true;
  mocks.record = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      mocks.record
        ? new Response(JSON.stringify(mocks.record), { status: 200 })
        : new Response("{}", { status: 404 }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/branding", () => {
  it("answers 404 while branding is off and 401 when signed out", async () => {
    mocks.enabled = false;
    expect((await get()).status).toBe(404);

    mocks.enabled = true;
    expect((await get(false)).status).toBe(401);
  });

  it("has no logo for an account that never added one", async () => {
    const response = await get();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ branding: { updatedAt: 0 } });
  });

  it("returns the stored logo", async () => {
    mocks.record = {
      fields: {
        logo: {
          mapValue: {
            fields: {
              contentType: { stringValue: "image/webp" },
              height: { integerValue: "120" },
              path: {
                stringValue: "branding/owner-uid/AbCdEfGhIjKlMnOpQrSt_-.webp",
              },
              url: {
                stringValue: "/logos/owner-uid/AbCdEfGhIjKlMnOpQrSt_-.webp",
              },
              width: { integerValue: "320" },
            },
          },
        },
        updatedAt: { timestampValue: "2026-11-30T09:00:00.000Z" },
      },
    };

    const { branding } = await (await get()).json();

    expect(branding.logo).toMatchObject({
      contentType: "image/webp",
      width: 320,
    });
  });
});
