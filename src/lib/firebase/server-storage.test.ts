import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("FIREBASE_API_KEY", "key");
  vi.stubEnv("FIREBASE_PROJECT_ID", "demo-project");
  vi.stubEnv("FIREBASE_STORAGE_BUCKET", "demo-project.firebasestorage.app");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

const load = () => import("./server-storage");
const path = "branding/user1/AbCdEfGhIjKlMnOpQrSt_-.png";
const bytes = Uint8Array.from([1, 2, 3]);

describe("uploadStorageObject", () => {
  it("uploads to the object name with the given type and the caller's token", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    const { uploadStorageObject } = await load();

    await uploadStorageObject(
      { bytes, contentType: "image/png", path },
      "token-1",
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      `https://firebasestorage.googleapis.com/v0/b/demo-project.firebasestorage.app/o?name=${encodeURIComponent(path)}`,
    );
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      Authorization: "Firebase token-1",
      "Content-Type": "image/png",
    });
    expect(init?.body).toBe(bytes);
  });

  it("uses the Storage emulator when it is configured", async () => {
    vi.stubEnv("FIREBASE_STORAGE_EMULATOR_HOST", "127.0.0.1:9199");
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    const { uploadStorageObject } = await load();

    await uploadStorageObject({ bytes, contentType: "image/png", path }, "t");

    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /^http:\/\/127\.0\.0\.1:9199\/v0\//,
    );
  });

  it("turns a rejected token into a 401 and a rules refusal into a 403, without Storage's text", async () => {
    const { uploadStorageObject } = await load();

    fetchMock.mockResolvedValueOnce(
      new Response('{"error":"secret detail"}', { status: 401 }),
    );
    await expect(
      uploadStorageObject({ bytes, contentType: "image/png", path }, "t"),
    ).rejects.toMatchObject({ message: "Unauthorised.", status: 401 });

    fetchMock.mockResolvedValueOnce(
      new Response('{"error":"secret detail"}', { status: 403 }),
    );
    await expect(
      uploadStorageObject({ bytes, contentType: "image/png", path }, "t"),
    ).rejects.toMatchObject({ status: 403 });

    fetchMock.mockResolvedValueOnce(
      new Response("secret detail", { status: 500 }),
    );
    await expect(
      uploadStorageObject({ bytes, contentType: "image/png", path }, "t"),
    ).rejects.toThrow("Storage upload failed with status 500.");
  });
});

describe("readStorageObject", () => {
  it("reads a file without a token", async () => {
    fetchMock.mockResolvedValue(new Response(bytes, { status: 200 }));
    const { readStorageObject } = await load();

    const response = await readStorageObject(path);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain(`/o/${encodeURIComponent(path)}?alt=media`);
    expect(init?.headers).toBeUndefined();
    expect(response?.status).toBe(200);
  });

  it("treats a missing or refused file as no file", async () => {
    const { readStorageObject } = await load();

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    expect(await readStorageObject(path)).toBeNull();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    expect(await readStorageObject(path)).toBeNull();
  });

  it("throws for any other failure", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
    const { readStorageObject } = await load();

    await expect(readStorageObject(path)).rejects.toThrow(
      "Storage read failed with status 500.",
    );
  });
});
