import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  BlobServiceRateLimited,
  BlobStoreSuspendedError,
  get,
  put,
} from "@vercel/blob";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UpstreamUnavailableError } from "@/lib/http/fetch-upstream";

vi.mock("@vercel/blob", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@vercel/blob")>()),
  get: vi.fn(),
  put: vi.fn(),
}));

import { readBlob, writeBlob } from "./server-blob";

const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47]);
const logoPath = "branding/owner/AbCdEfGhIjKlMnOpQrSt_-.png";
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "blob-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.mocked(put).mockReset();
  vi.mocked(get).mockReset();
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(dir, { force: true, recursive: true });
});

describe("local backend", () => {
  it("writes under .local-blobs and reads the same bytes back", async () => {
    await writeBlob({ bytes, contentType: "image/png", path: logoPath });

    expect(await readFile(path.join(dir, ".local-blobs", logoPath))).toEqual(
      Buffer.from(bytes),
    );
    expect(
      new Uint8Array(await (await readBlob(logoPath))!.arrayBuffer()),
    ).toEqual(bytes);
    expect(put).not.toHaveBeenCalled();
  });

  it("answers null for a missing file and refuses to overwrite one", async () => {
    expect(await readBlob(logoPath)).toBeNull();

    await writeBlob({ bytes, contentType: "image/png", path: logoPath });
    await expect(
      writeBlob({ bytes, contentType: "image/png", path: logoPath }),
    ).rejects.toThrow();
  });

  it("refuses a path that climbs out of the folder", async () => {
    await expect(
      writeBlob({ bytes, contentType: "image/png", path: "../escape.png" }),
    ).rejects.toThrow("outside");
  });
});

describe("vercel backend", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("STAGING_BLOB_READ_WRITE_TOKEN", "staging-token");
  });

  it("puts a private, non-overwriting blob with the environment's token", async () => {
    await writeBlob({ bytes, contentType: "image/png", path: logoPath });

    expect(put).toHaveBeenCalledWith(logoPath, expect.any(Buffer), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "image/png",
      token: "staging-token",
    });
  });

  it("streams a stored blob, and answers null when it is missing", async () => {
    vi.mocked(get).mockResolvedValueOnce({
      statusCode: 200,
      stream: new Response(bytes).body!,
    } as Awaited<ReturnType<typeof get>>);

    const stored = await readBlob(logoPath);
    expect(new Uint8Array(await stored!.arrayBuffer())).toEqual(bytes);
    expect(get).toHaveBeenCalledWith(logoPath, {
      access: "private",
      token: "staging-token",
    });

    vi.mocked(get).mockResolvedValueOnce(null);
    expect(await readBlob(logoPath)).toBeNull();
  });

  it("turns a rate limit or suspended store into UpstreamUnavailableError", async () => {
    vi.mocked(put).mockRejectedValueOnce(new BlobServiceRateLimited(10));
    await expect(
      writeBlob({ bytes, contentType: "image/png", path: logoPath }),
    ).rejects.toBeInstanceOf(UpstreamUnavailableError);

    vi.mocked(get).mockRejectedValueOnce(new BlobStoreSuspendedError());
    await expect(readBlob(logoPath)).rejects.toBeInstanceOf(
      UpstreamUnavailableError,
    );
  });

  it("rethrows other failures unchanged", async () => {
    const failure = new Error("boom");
    vi.mocked(put).mockRejectedValueOnce(failure);

    await expect(
      writeBlob({ bytes, contentType: "image/png", path: logoPath }),
    ).rejects.toBe(failure);
  });
});

describe("no backend", () => {
  it("throws instead of falling back to the disk", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");

    await expect(readBlob(logoPath)).rejects.toThrow("not configured");
  });
});
