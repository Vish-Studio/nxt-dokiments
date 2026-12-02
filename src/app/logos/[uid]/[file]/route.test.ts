import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";

  return { enabled: false };
});

vi.mock("@/lib/branding/feature-flag", () => ({
  get brandingEnabled() {
    return mocks.enabled;
  },
}));

vi.mock("@/lib/blob/server-blob", () => ({
  readBlob: vi.fn(),
}));

import { readBlob } from "@/lib/blob/server-blob";
import { UpstreamUnavailableError } from "@/lib/http/fetch-upstream";

import { GET } from "./route";

const FILE = "AbCdEfGhIjKlMnOpQrSt_-.png";
const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);
const readBlobMock = vi.mocked(readBlob);

const get = (uid = "owner", file = FILE) =>
  GET(new Request(`http://localhost/logos/${uid}/${file}`), {
    params: Promise.resolve({ file, uid }),
  });

beforeEach(() => {
  readBlobMock.mockReset();
  readBlobMock.mockImplementation(
    async () =>
      new Response(bytes, {
        headers: { "Content-Type": "text/html" },
        status: 200,
      }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /logos/:uid/:file", () => {
  it("serves the file with its allow-listed type and a year-long cache, never the store's type", async () => {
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
  ])("answers 404 for %s without asking the store", async (_, uid, file) => {
    expect((await get(uid, file)).status).toBe(404);
    expect(readBlobMock).not.toHaveBeenCalled();
  });

  it("answers 404 when the store has no such logo", async () => {
    readBlobMock.mockResolvedValue(null);

    expect((await get()).status).toBe(404);
  });

  it("answers 404 when no blob store is configured for this deployment", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("STAGING_BLOB_READ_WRITE_TOKEN", "");

    expect((await get()).status).toBe(404);
    expect(readBlobMock).not.toHaveBeenCalled();
  });

  it("answers 503 when the store can't be reached", async () => {
    readBlobMock.mockRejectedValue(new UpstreamUnavailableError("down"));

    expect((await get()).status).toBe(503);
  });
});
