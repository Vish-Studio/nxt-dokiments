import { describe, expect, it } from "vitest";

import {
  formatMegabytes,
  logoAlertCopy,
  logoRefusalCopy,
  logoUploadAlert,
  parseLogoRefusal,
  logoUploadFailedCopy,
} from "./logo-refusal";

describe("logoRefusalCopy", () => {
  it("explains each refusal with the approved words", () => {
    expect(logoRefusalCopy({ reason: "svg" })).toEqual({
      detail: "Export your logo as a PNG, JPEG or WebP image and upload that.",
      title: "This file is an SVG, which can't be used.",
    });
    expect(logoRefusalCopy({ label: "HEIC", reason: "type" })).toEqual({
      detail: "Upload a PNG, JPEG or WebP image.",
      title: "This file is a HEIC, which can't be used.",
    });
    expect(logoRefusalCopy({ reason: "tooLarge", size: 2_516_582 }).title).toBe(
      "This file is 2.4 MB, over the 1 MB limit.",
    );
    expect(
      logoRefusalCopy({ height: 1_200, reason: "tooManyPixels", width: 3_200 }),
    ).toEqual({
      detail: "Resize it so its longest side is 2,000 px or less.",
      title: "This image is 3,200 × 1,200 px, over the 2,000 px limit.",
    });
    expect(logoRefusalCopy({ reason: "unreadable" }).title).toBe(
      "We couldn't read this file as an image.",
    );
  });

  it("falls back to a general sentence for an unknown type", () => {
    expect(logoRefusalCopy({ reason: "type" }).title).toBe(
      "This type of file can't be used.",
    );
  });

  it("has the words for a failed upload", () => {
    expect(logoUploadFailedCopy.title).toBe("Your logo couldn't be uploaded.");
  });
});

describe("formatMegabytes", () => {
  it("prints megabytes of 1,048,576 bytes to one decimal place", () => {
    expect(formatMegabytes(1_048_577)).toBe("1.0");
    expect(formatMegabytes(10_485_760)).toBe("10.0");
  });
});

describe("parseLogoRefusal", () => {
  it("reads each refusal the upload route sends", () => {
    expect(parseLogoRefusal({ refusal: { reason: "svg" } })).toEqual({
      reason: "svg",
    });
    expect(
      parseLogoRefusal({ refusal: { reason: "tooLarge", size: 2_516_582 } }),
    ).toEqual({ reason: "tooLarge", size: 2_516_582 });
    expect(
      parseLogoRefusal({
        refusal: { height: 1200, reason: "tooManyPixels", width: 3200 },
      }),
    ).toEqual({ height: 1200, reason: "tooManyPixels", width: 3200 });
    expect(
      parseLogoRefusal({ refusal: { label: "GIF", reason: "type" } }),
    ).toEqual({ label: "GIF", reason: "type" });
  });

  it("reads anything unexpected as unreadable", () => {
    expect(parseLogoRefusal(null)).toEqual({ reason: "unreadable" });
    expect(parseLogoRefusal({ refusal: { reason: "evil" } })).toEqual({
      reason: "unreadable",
    });
    expect(parseLogoRefusal({ refusal: { reason: "tooLarge" } })).toEqual({
      reason: "unreadable",
    });
  });

  it("drops a type label this app doesn't know", () => {
    expect(
      parseLogoRefusal({ refusal: { label: "<b>Hi</b>", reason: "type" } }),
    ).toEqual({ reason: "type" });
  });
});

describe("logoUploadAlert", () => {
  it("is null for a success", () => {
    expect(logoUploadAlert(200, { branding: {} })).toBeNull();
  });

  it("reads the server's refusal, or unreadable for a garbage body", () => {
    expect(logoUploadAlert(415, { refusal: { reason: "svg" } })).toEqual({
      kind: "refusal",
      refusal: { reason: "svg" },
    });
    expect(logoUploadAlert(422, null)).toEqual({
      kind: "refusal",
      refusal: { reason: "unreadable" },
    });
  });

  it("tells too many uploads apart from a failed one", () => {
    expect(logoUploadAlert(429, null)).toEqual({ kind: "rateLimited" });
    expect(logoUploadAlert(500, { error: "Boom" })).toEqual({
      kind: "uploadFailed",
    });
    expect(logoUploadAlert(403, null)).toEqual({ kind: "uploadFailed" });
  });
});

describe("logoAlertCopy", () => {
  it("has words for every alert", () => {
    expect(logoAlertCopy({ kind: "loadFailed" }).title).toBe(
      "Your logo couldn't be loaded.",
    );
    expect(logoAlertCopy({ kind: "rateLimited" }).title).toBe(
      "You've changed your logo many times in the last hour.",
    );
    expect(logoAlertCopy({ kind: "removeFailed" })).toEqual({
      detail:
        "Check your connection and try again. It is still on new documents.",
      title: "Your logo couldn't be removed.",
    });
    expect(logoAlertCopy({ kind: "uploadFailed" }).title).toBe(
      "Your logo couldn't be uploaded.",
    );
    expect(
      logoAlertCopy({ kind: "refusal", refusal: { reason: "svg" } }).title,
    ).toBe("This file is an SVG, which can't be used.");
  });
});
