import { describe, expect, it, vi } from "vitest";

import { inlineImage } from "./inline-image";

const URL = "/logos/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png";
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const decode = async () => {};

const respond = (type: string, status = 200) =>
  vi.fn(
    async () =>
      new Response(status === 200 ? png : null, {
        headers: { "Content-Type": type },
        status,
      }),
  );

describe("inlineImage", () => {
  it("returns the logo as a data URL with its own type", async () => {
    expect(
      await inlineImage(URL, { decode, fetcher: respond("image/png") }),
    ).toBe(`data:image/png;base64,${btoa(String.fromCharCode(...png))}`);
  });

  it("returns null for a missing file", async () => {
    expect(
      await inlineImage(URL, { decode, fetcher: respond("image/png", 404) }),
    ).toBeNull();
  });

  it("returns null for a network error", async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });

    expect(await inlineImage(URL, { decode, fetcher })).toBeNull();
  });

  it("returns null for a response that isn't PNG, JPEG or WebP", async () => {
    expect(
      await inlineImage(URL, { decode, fetcher: respond("image/svg+xml") }),
    ).toBeNull();
    expect(
      await inlineImage(URL, { decode, fetcher: respond("text/html") }),
    ).toBeNull();
  });

  it("never fetches another site's URL", async () => {
    const fetcher = respond("image/png");

    expect(
      await inlineImage("https://evil.example/logo.png", { decode, fetcher }),
    ).toBeNull();
    expect(
      await inlineImage("//evil.example/logo.png", { decode, fetcher }),
    ).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("returns null when the bytes don't decode", async () => {
    expect(
      await inlineImage(URL, {
        decode: async () => {
          throw new Error("InvalidStateError");
        },
        fetcher: respond("image/png"),
      }),
    ).toBeNull();
  });
});
