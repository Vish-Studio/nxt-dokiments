import { sealData } from "iron-session";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
  process.env.FIREBASE_STORAGE_BUCKET = "test-project.firebasestorage.app";
  process.env.SESSION_SECRET = "a-test-secret-that-is-at-least-32-characters";

  return { enabled: true };
});

vi.mock("@/lib/branding/feature-flag", () => ({
  get brandingEnabled() {
    return mocks.enabled;
  },
}));

import { serverFirebaseConfig } from "@/lib/firebase/server-config";
import { sessionOptions } from "@/lib/session";

import { DELETE, PUT } from "./route";

type Call = { body: unknown; headers: Headers; method: string; url: string };

let calls: Call[];
let storageStatus: number;
let storedRecord: object | null;

const png = (width: number, height: number, padding = 0) => {
  const header = [
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48,
    0x44, 0x52,
  ];
  const u32 = (value: number) => [
    (value >>> 24) & 0xff,
    (value >> 16) & 0xff,
    (value >> 8) & 0xff,
    value & 0xff,
  ];

  return Uint8Array.from([
    ...header,
    ...u32(width),
    ...u32(height),
    8,
    6,
    0,
    0,
    0,
    ...new Array(padding).fill(0),
  ]);
};

const installFetch = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);

      calls.push({
        body: init?.body,
        headers: new Headers(init?.headers),
        method: init?.method ?? "GET",
        url,
      });

      if (url.includes("firebasestorage")) {
        return new Response("{}", { status: storageStatus });
      }
      if ((init?.method ?? "GET") === "GET") {
        return storedRecord
          ? new Response(JSON.stringify(storedRecord), { status: 200 })
          : new Response("{}", { status: 404 });
      }

      return new Response(String(init?.body ?? "{}"), { status: 200 });
    }),
  );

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

const put = async (
  body: BodyInit | null,
  {
    headers = {},
    signedIn = true,
  }: { headers?: Record<string, string>; signedIn?: boolean } = {},
) =>
  PUT(
    new Request("http://localhost/api/branding/logo", {
      body,
      headers: {
        ...headers,
        ...(signedIn ? { cookie: await sessionCookie() } : {}),
      },
      method: "PUT",
    }),
    { params: Promise.resolve({}) },
  );

const form = (
  bytes: Uint8Array<ArrayBuffer>,
  name = "logo.png",
  type = "image/png",
) => {
  const data = new FormData();
  data.set("file", new File([bytes], name, { type }));
  return data;
};

const storageCalls = () =>
  calls.filter((call) => call.url.includes("firebasestorage"));
const firestoreWrites = () => calls.filter((call) => call.method === "PATCH");

beforeEach(() => {
  calls = [];
  storageStatus = 200;
  storedRecord = null;
  mocks.enabled = true;
  serverFirebaseConfig.storageBucket = "test-project.firebasestorage.app";
  installFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PUT /api/branding/logo", () => {
  it("answers 404 while branding is off and 401 when signed out", async () => {
    mocks.enabled = false;
    expect((await put(form(png(10, 10)))).status).toBe(404);

    mocks.enabled = true;
    expect((await put(form(png(10, 10)), { signedIn: false })).status).toBe(
      401,
    );
  });

  it("answers 503 when no Storage bucket is configured", async () => {
    serverFirebaseConfig.storageBucket = "";

    expect((await put(form(png(10, 10)))).status).toBe(503);
    expect(storageCalls()).toHaveLength(0);
  });

  it("answers 400 for a JSON body and for a form with no file", async () => {
    expect(
      (
        await put(JSON.stringify({ file: "x" }), {
          headers: { "Content-Type": "application/json" },
        })
      ).status,
    ).toBe(400);
    expect((await put(new FormData())).status).toBe(400);
  });

  it("refuses a file over 1 MB with 413", async () => {
    const response = await put(form(png(10, 10, 1_048_576)));

    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({
      error: "This file is 1.0 MB, over the 1 MB limit.",
      refusal: { reason: "tooLarge" },
    });
  });

  it("refuses a request whose declared length is far over 1 MB before reading it", async () => {
    const response = await put(form(png(10, 10)), {
      headers: { "content-length": "2000000" },
    });

    expect(response.status).toBe(413);
    expect(calls).toHaveLength(0);
  });

  it("answers 429 after 20 uploads in the current hour, before storing anything", async () => {
    storedRecord = {
      fields: {
        uploads: {
          mapValue: {
            fields: {
              count: { integerValue: "20" },
              windowStartedAt: { timestampValue: new Date().toISOString() },
            },
          },
        },
      },
    };

    expect((await put(form(png(770, 300)))).status).toBe(429);
    expect(storageCalls()).toHaveLength(0);
    expect(firestoreWrites()).toHaveLength(0);
  });

  it("starts a new hour's count once the window has passed", async () => {
    storedRecord = {
      fields: {
        uploads: {
          mapValue: {
            fields: {
              count: { integerValue: "20" },
              windowStartedAt: {
                timestampValue: new Date(
                  Date.now() - 61 * 60 * 1000,
                ).toISOString(),
              },
            },
          },
        },
      },
    };

    expect((await put(form(png(770, 300)))).status).toBe(200);

    const body = JSON.parse(String(firestoreWrites()[0].body)) as {
      fields: {
        uploads: { mapValue: { fields: { count: { integerValue: string } } } };
      };
    };
    expect(body.fields.uploads.mapValue.fields.count.integerValue).toBe("1");
  });

  it("refuses an SVG and a GIF named .png with 415", async () => {
    expect(
      (
        await put(
          form(new TextEncoder().encode("<svg/>"), "logo.svg", "image/svg+xml"),
        )
      ).status,
    ).toBe(415);
    expect(
      (await put(form(new TextEncoder().encode("GIF89a...."), "logo.png")))
        .status,
    ).toBe(415);
    expect(storageCalls()).toHaveLength(0);
  });

  it("refuses a side over 2,000 px and a cut-off header with 422", async () => {
    expect((await put(form(png(2001, 10)))).status).toBe(422);
    expect((await put(form(png(10, 10).subarray(0, 20)))).status).toBe(422);
  });

  it("stores the file under the caller's folder with the type its bytes show, then records it", async () => {
    const response = await put(form(png(770, 300), "logo.jpeg", "image/jpeg"));

    expect(response.status).toBe(200);

    const [upload] = storageCalls();
    const name = decodeURIComponent(
      new URL(upload.url).searchParams.get("name") ?? "",
    );
    expect(name).toMatch(/^branding\/owneruid\/[A-Za-z0-9_-]{22}\.png$/);
    expect(upload.headers.get("content-type")).toBe("image/png");
    expect(upload.headers.get("authorization")).toBe("Firebase h.e30.s");

    expect(firestoreWrites()).toHaveLength(1);
    const { branding } = await response.json();
    expect(branding.logo).toEqual({
      contentType: "image/png",
      height: 300,
      path: name,
      url: `/logos/${name.slice("branding/".length)}`,
      width: 770,
    });
    expect(branding.logoFile).toMatchObject({
      name: "logo.jpeg",
      sizeBytes: png(770, 300).byteLength,
    });
  });

  it("records nothing when the upload fails, so the previous logo stands", async () => {
    storageStatus = 403;

    expect((await put(form(png(770, 300)))).status).toBe(403);
    expect(firestoreWrites()).toHaveLength(0);
  });
});

describe("DELETE /api/branding/logo", () => {
  const del = async (signedIn = true) =>
    DELETE(
      new Request("http://localhost/api/branding/logo", {
        headers: signedIn ? { cookie: await sessionCookie() } : {},
        method: "DELETE",
      }),
      { params: Promise.resolve({}) },
    );

  it("answers 404 while off and 401 when signed out", async () => {
    mocks.enabled = false;
    expect((await del()).status).toBe(404);

    mocks.enabled = true;
    expect((await del(false)).status).toBe(401);
  });

  it("clears the logo through the mask and never touches Storage", async () => {
    const response = await del();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      branding: { updatedAt: expect.any(Number) },
    });
    expect(storageCalls()).toHaveLength(0);

    const [write] = firestoreWrites();
    expect(write.url).toContain("users/owneruid/branding/profile");
    expect(write.url).toContain("updateMask.fieldPaths=logo");
    expect(
      Object.keys(
        (JSON.parse(String(write.body)) as { fields: object }).fields,
      ),
    ).toEqual(["updatedAt"]);
  });
});
