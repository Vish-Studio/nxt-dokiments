import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
  process.env.FIREBASE_STORAGE_BUCKET = "test-project.firebasestorage.app";

  return { enabled: false };
});

vi.mock("@/lib/branding/feature-flag", () => ({
  get brandingEnabled() {
    return mocks.enabled;
  },
}));

import { serverFirebaseConfig } from "@/lib/firebase/server-config";

import { GET } from "./route";

const FILE = "AbCdEfGhIjKlMnOpQrSt_-.png";
const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);
let storage: () => Promise<Response>;

const get = (uid = "owner", file = FILE) =>
  GET(new Request(`http://localhost/logos/${uid}/${file}`), {
    params: Promise.resolve({ file, uid }),
  });

beforeEach(() => {
  serverFirebaseConfig.storageBucket = "test-project.firebasestorage.app";
  storage = async () =>
    new Response(bytes, {
      headers: { "Content-Type": "text/html" },
      status: 200,
    });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => storage()),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /logos/:uid/:file", () => {
  it("serves the file with its allow-listed type and a year-long cache, never Storage's type", async () => {
    const response = await get();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toBe(
      "default-src 'none'",
    );
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  it("serves logos while branding is switched off", async () => {
    mocks.enabled = false;

    expect((await get()).status).toBe(200);
  });

  it.each([
    ["a malformed uid", "a.b", FILE],
    ["a short file ID", "owner", "abc.png"],
    ["an SVG", "owner", FILE.replace(".png", ".svg")],
    ["a path climb", "owner", ".."],
  ])("answers 404 for %s without asking Storage", async (_, uid, file) => {
    expect((await get(uid, file)).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers 404 when Storage has no such logo or refuses it", async () => {
    storage = async () => new Response(null, { status: 404 });
    expect((await get()).status).toBe(404);

    storage = async () => new Response(null, { status: 403 });
    expect((await get()).status).toBe(404);
  });

  it("answers 404 when no Storage bucket is configured", async () => {
    serverFirebaseConfig.storageBucket = "";

    expect((await get()).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers 503 when Storage can't be reached", async () => {
    storage = async () => {
      throw Object.assign(new TypeError("fetch failed"), {
        cause: { code: "ECONNREFUSED" },
      });
    };

    expect((await get()).status).toBe(503);
  });
});
