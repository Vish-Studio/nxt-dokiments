import { describe, expect, it } from "vitest";

import {
  extensionFor,
  isRenderableLogoSrc,
  logoObjectPath,
  logoUrlFor,
  parseLogoAssetParams,
} from "./logo-paths";

const fileId = "AbCdEfGhIjKlMnOpQrSt_-";

describe("logo paths", () => {
  it("turns a Storage path into the same-origin URL", () => {
    const path = logoObjectPath("user1", fileId, extensionFor("image/png"));

    expect(path).toBe(`branding/user1/${fileId}.png`);
    expect(logoUrlFor(path)).toBe(`/logos/user1/${fileId}.png`);
  });

  it("parses a well-formed logo URL into its Storage path and type", () => {
    expect(
      parseLogoAssetParams({ file: `${fileId}.webp`, uid: "user1" }),
    ).toEqual({
      contentType: "image/webp",
      path: `branding/user1/${fileId}.webp`,
    });
  });

  it.each([
    ["a path climb", { file: "..", uid: "user1" }],
    ["a slash in the uid", { file: `${fileId}.png`, uid: "a/b" }],
    ["an empty uid", { file: `${fileId}.png`, uid: "" }],
    ["an SVG", { file: `${fileId}.svg`, uid: "user1" }],
    [
      "a 21-character file ID",
      { file: `${fileId.slice(1)}.png`, uid: "user1" },
    ],
    ["no extension", { file: fileId, uid: "user1" }],
  ])("rejects %s", (_, params) => {
    expect(parseLogoAssetParams(params)).toBeNull();
  });
});

describe("isRenderableLogoSrc", () => {
  it("accepts a same-origin logo and an inline PNG, JPEG or WebP", () => {
    expect(isRenderableLogoSrc(`/logos/user1/${fileId}.jpg`)).toBe(true);
    expect(isRenderableLogoSrc("data:image/png;base64,iVBORw0KGgo=")).toBe(
      true,
    );
    expect(isRenderableLogoSrc("data:image/webp;base64,UklGRg==")).toBe(true);
  });

  it.each([
    "https://example.com/logo.png",
    `//example.com/logos/user1/${fileId}.png`,
    "data:image/svg+xml;base64,PHN2Zz4=",
    "javascript:alert(1)",
    `/logos/user1/${fileId}.png?x=1`,
  ])("rejects %s", (src) => {
    expect(isRenderableLogoSrc(src)).toBe(false);
  });
});
