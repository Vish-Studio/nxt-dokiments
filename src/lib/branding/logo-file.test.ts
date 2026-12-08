import { describe, expect, it } from "vitest";

import { checkLogoFile, LOGO_MAX_BYTES, readImageFacts } from "./logo-file";

const bytes = (...parts: (number[] | string | Uint8Array)[]) =>
  Uint8Array.from(
    parts.flatMap((part) =>
      typeof part === "string"
        ? [...part].map((character) => character.charCodeAt(0))
        : [...part],
    ),
  );
const u16be = (value: number) => [(value >> 8) & 0xff, value & 0xff];
const u32be = (value: number) => [
  (value >>> 24) & 0xff,
  (value >> 16) & 0xff,
  (value >> 8) & 0xff,
  value & 0xff,
];
const u16le = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const u24le = (value: number) => [
  value & 0xff,
  (value >> 8) & 0xff,
  (value >> 16) & 0xff,
];

const png = (width: number, height: number) =>
  bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    u32be(13),
    "IHDR",
    u32be(width),
    u32be(height),
    [8, 6, 0, 0, 0],
  );

/** A JPEG with an optional EXIF orientation, then a frame header of the given kind. */
const jpeg = (
  width: number,
  height: number,
  { frame = 0xc0, orientation }: { frame?: number; orientation?: number } = {},
) => {
  const app1 =
    orientation === undefined
      ? []
      : [
          0xff,
          0xe1,
          ...u16be(2 + 6 + 8 + 2 + 12),
          ...bytes("Exif", [0, 0], "MM", [0x00, 0x2a], u32be(8)),
          ...u16be(1),
          ...u16be(0x0112),
          ...u16be(3),
          ...u32be(1),
          ...u16be(orientation),
          0,
          0,
        ];

  return bytes(
    [0xff, 0xd8],
    [
      0xff,
      0xe0,
      ...u16be(16),
      ...bytes("JFIF", [0], [1, 1, 0], u16be(1), u16be(1), [0, 0]),
    ],
    app1,
    [0xff, frame, ...u16be(17), 8, ...u16be(height), ...u16be(width), 3],
    new Array(9).fill(0),
  );
};

const webpLossy = (width: number, height: number) =>
  bytes(
    "RIFF",
    [0, 0, 0, 0],
    "WEBP",
    "VP8 ",
    [0, 0, 0, 0],
    [0, 0, 0],
    [0x9d, 0x01, 0x2a],
    u16le(width),
    u16le(height),
  );

const webpLossless = (width: number, height: number) => {
  const w = width - 1;
  const h = height - 1;

  return bytes(
    "RIFF",
    [0, 0, 0, 0],
    "WEBP",
    "VP8L",
    [0, 0, 0, 0],
    [0x2f],
    [
      w & 0xff,
      ((w >> 8) & 0x3f) | ((h & 0x03) << 6),
      (h >> 2) & 0xff,
      (h >> 10) & 0x0f,
    ],
  );
};

const webpExtended = (width: number, height: number) =>
  bytes(
    "RIFF",
    [0, 0, 0, 0],
    "WEBP",
    "VP8X",
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    u24le(width - 1),
    u24le(height - 1),
  );

describe("readImageFacts", () => {
  it("reads a PNG's size from its header", () => {
    expect(readImageFacts(png(770, 300))).toEqual({
      contentType: "image/png",
      height: 300,
      kind: "image",
      width: 770,
    });
  });

  it("reads a JPEG's size from a baseline and a progressive frame", () => {
    expect(readImageFacts(jpeg(640, 480))).toMatchObject({
      height: 480,
      width: 640,
    });
    expect(readImageFacts(jpeg(640, 480, { frame: 0xc2 }))).toMatchObject({
      contentType: "image/jpeg",
      height: 480,
      width: 640,
    });
  });

  it("swaps a JPEG's sides when EXIF turns it a quarter", () => {
    expect(readImageFacts(jpeg(640, 480, { orientation: 6 }))).toMatchObject({
      height: 640,
      width: 480,
    });
    expect(readImageFacts(jpeg(640, 480, { orientation: 3 }))).toMatchObject({
      height: 480,
      width: 640,
    });
  });

  it("reads lossy, lossless and extended WebP sizes", () => {
    expect(readImageFacts(webpLossy(320, 120))).toMatchObject({
      contentType: "image/webp",
      height: 120,
      width: 320,
    });
    expect(readImageFacts(webpLossless(1999, 37))).toMatchObject({
      height: 37,
      width: 1999,
    });
    expect(readImageFacts(webpExtended(2400, 900))).toMatchObject({
      height: 900,
      width: 2400,
    });
  });

  it("recognises SVG with or without an XML prolog and a byte order mark", () => {
    expect(
      readImageFacts(bytes('<svg xmlns="http://www.w3.org/2000/svg">')),
    ).toEqual({
      kind: "other",
      label: "SVG",
    });
    expect(
      readImageFacts(
        bytes([0xef, 0xbb, 0xbf], '  <?xml version="1.0"?><svg/>'),
      ),
    ).toEqual({
      kind: "other",
      label: "SVG",
    });
  });

  it("names GIF, PDF and HEIC files", () => {
    expect(readImageFacts(bytes("GIF89a", [1, 0, 1, 0]))).toEqual({
      kind: "other",
      label: "GIF",
    });
    expect(readImageFacts(bytes("%PDF-1.7"))).toEqual({
      kind: "other",
      label: "PDF",
    });
    expect(readImageFacts(bytes([0, 0, 0, 24], "ftypheic"))).toEqual({
      kind: "other",
      label: "HEIC",
    });
  });

  it("is unreadable for a cut-off header, empty bytes and random bytes", () => {
    expect(readImageFacts(png(10, 10).subarray(0, 20))).toEqual({
      kind: "unreadable",
    });
    expect(readImageFacts(jpeg(10, 10).subarray(0, 30))).toEqual({
      kind: "unreadable",
    });
    expect(readImageFacts(new Uint8Array())).toEqual({ kind: "unreadable" });
    expect(readImageFacts(bytes([0x13, 0x37, 0x42, 0x99, 0x01]))).toEqual({
      kind: "unreadable",
    });
  });

  it("is unreadable for an image that says it has no pixels", () => {
    expect(readImageFacts(png(0, 300))).toEqual({ kind: "unreadable" });
  });
});

describe("checkLogoFile", () => {
  it("accepts a PNG of exactly 1 MB", () => {
    expect(
      checkLogoFile({ bytes: png(770, 300), size: LOGO_MAX_BYTES }),
    ).toMatchObject({
      ok: true,
    });
  });

  it("refuses one byte over 1 MB, before reading the file", () => {
    expect(
      checkLogoFile({
        bytes: bytes("not even an image"),
        size: LOGO_MAX_BYTES + 1,
      }),
    ).toEqual({
      ok: false,
      refusal: { reason: "tooLarge", size: LOGO_MAX_BYTES + 1 },
    });
  });

  it("refuses an SVG renamed to .png, and other types by name", () => {
    expect(checkLogoFile({ bytes: bytes("<svg/>"), size: 6 })).toEqual({
      ok: false,
      refusal: { reason: "svg" },
    });
    expect(checkLogoFile({ bytes: bytes("GIF89a"), size: 6 })).toEqual({
      ok: false,
      refusal: { label: "GIF", reason: "type" },
    });
  });

  it("refuses a side over 2,000 px and accepts exactly 2,000 px", () => {
    expect(checkLogoFile({ bytes: png(2001, 10), size: 100 })).toEqual({
      ok: false,
      refusal: { height: 10, reason: "tooManyPixels", width: 2001 },
    });
    expect(checkLogoFile({ bytes: png(10, 2001), size: 100 })).toMatchObject({
      ok: false,
    });
    expect(checkLogoFile({ bytes: png(2000, 2000), size: 100 })).toMatchObject({
      ok: true,
    });
  });

  it("refuses a file whose image header can't be read", () => {
    expect(
      checkLogoFile({ bytes: png(10, 10).subarray(0, 20), size: 20 }),
    ).toEqual({
      ok: false,
      refusal: { reason: "unreadable" },
    });
  });
});
