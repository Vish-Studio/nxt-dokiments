import { sealData } from "iron-session";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
  process.env.SESSION_SECRET = "a-test-secret-that-is-at-least-32-characters";

  return { enabled: true };
});

vi.mock("@/lib/branding/feature-flag", () => ({
  get brandingEnabled() {
    return mocks.enabled;
  },
}));

vi.mock("@/lib/firebase/server-catalog", () => ({
  getTemplateById: async (id: string) =>
    id === "invoice"
      ? {
          description: "Bill a client",
          documentType: "invoice",
          fields: [{ key: "title", label: "Title", type: "text" }],
          id: "invoice",
          name: "Invoice",
          style: { id: "classic" },
        }
      : null,
}));

import { sessionOptions } from "@/lib/session";

import { POST } from "./route";

const FILE = "AbCdEfGhIjKlMnOpQrSt_-.png";
const logo = {
  contentType: "image/png",
  height: 300,
  path: `branding/owneruid/${FILE}`,
  url: `/logos/owneruid/${FILE}`,
  width: 770,
};
const logoValue = {
  mapValue: {
    fields: {
      contentType: { stringValue: logo.contentType },
      height: { integerValue: String(logo.height) },
      path: { stringValue: logo.path },
      url: { stringValue: logo.url },
      width: { integerValue: String(logo.width) },
    },
  },
};

let brandingRecord: "logo" | "none" | "fails";
let writes: { body: { fields: Record<string, unknown> }; url: string }[];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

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
        uid: "owneruid",
      },
    },
    { password: sessionOptions.password, ttl: 3600 },
  );
  return `${sessionOptions.cookieName}=${sealed}`;
};

const post = async (body: unknown = {}) =>
  POST(
    new Request("http://localhost/api/documents", {
      body: JSON.stringify({
        name: "June Retainer",
        templateId: "invoice",
        values: { title: "Invoice" },
        ...(body as object),
      }),
      headers: {
        "Content-Type": "application/json",
        cookie: await sessionCookie(),
      },
      method: "POST",
    }),
    { params: Promise.resolve({}) },
  );

beforeEach(() => {
  mocks.enabled = true;
  brandingRecord = "logo";
  writes = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);

      if (init?.method === "PATCH") {
        const body = JSON.parse(String(init.body));
        writes.push({ body, url });
        return json(body);
      }
      if (url.includes("/users/owneruid/branding/profile")) {
        if (brandingRecord === "fails") return json({}, 500);
        return brandingRecord === "logo"
          ? json({ fields: { logo: logoValue } })
          : json({}, 404);
      }
      return json({}, 404);
    }),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/documents: logo", () => {
  it("freezes the account's current logo onto the new document", async () => {
    const response = await post();

    expect(response.status).toBe(201);
    expect((await response.json()).document.branding).toEqual({ logo });
    expect(writes[0].body.fields.branding).toEqual({
      mapValue: { fields: { logo: logoValue } },
    });
  });

  it("writes no branding field when the account has no logo", async () => {
    brandingRecord = "none";

    const response = await post();

    expect(response.status).toBe(201);
    expect(writes[0].body.fields).not.toHaveProperty("branding");
    expect((await response.json()).document).not.toHaveProperty("branding");
  });

  it("writes no branding while branding is off, without reading the record", async () => {
    mocks.enabled = false;

    await post();

    expect(writes[0].body.fields).not.toHaveProperty("branding");
    expect(
      vi
        .mocked(fetch)
        .mock.calls.some(([url]) => String(url).includes("/branding/")),
    ).toBe(false);
  });

  it("stores showLogo only when the logo is hidden", async () => {
    await post({ showLogo: false });
    expect(writes[0].body.fields.showLogo).toEqual({ booleanValue: false });

    writes.length = 0;
    const response = await post({ showLogo: true });

    expect(writes[0].body.fields).not.toHaveProperty("showLogo");
    expect((await response.json()).document).not.toHaveProperty("showLogo");
  });

  it("ignores a logo sent in the request", async () => {
    brandingRecord = "none";

    await post({ branding: { logo } });

    expect(writes[0].body.fields).not.toHaveProperty("branding");
  });

  it("fails the create when the logo can't be read, rather than dropping it", async () => {
    brandingRecord = "fails";

    const response = await post();

    expect(response.status).toBe(500);
    expect(writes).toHaveLength(0);
  });
});
