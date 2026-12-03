/**
 * Checks an uploaded logo file from its bytes: what kind of file it really
 * is, and its size in pixels.
 *
 * The same checks run in the browser (so a refusal shows at once, before
 * anything is sent) and in the upload route (so a request that skips the
 * browser is refused too). The declared type and the file name are never
 * trusted; only the bytes are. Pure and free of DOM or Node APIs, so both
 * sides import it.
 */

/**
 * The largest logo file accepted, in bytes. "1 MB" means 1,048,576 bytes
 * everywhere: here, in the upload route, in the Storage rules and in the
 * refusal copy.
 */
export const LOGO_MAX_BYTES = 1_048_576;

/** The longest side a logo may have, in pixels. */
export const LOGO_MAX_SIDE = 2_000;

/** The image types a logo may be. SVG is refused because it can run script. */
export const logoContentTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

/** One of the {@link logoContentTypes}. */
export type LogoContentType = (typeof logoContentTypes)[number];

/** Recognised file kinds that are not accepted, by the name users know them by. */
export type OtherFileLabel =
  "AVIF" | "BMP" | "GIF" | "HEIC" | "PDF" | "SVG" | "TIFF";

/**
 * What a file's bytes say it is.
 *
 * - `image`: a PNG, JPEG or WebP whose header could be read, with its size as
 *   displayed (a JPEG rotated by its EXIF orientation reports the rotated size).
 * - `other`: a recognised file of a type that is not accepted.
 * - `unreadable`: anything else, including a truncated or damaged header.
 */
export type ImageFacts =
  | {
      contentType: LogoContentType;
      height: number;
      kind: "image";
      width: number;
    }
  | { kind: "other"; label: OtherFileLabel }
  | { kind: "unreadable" };

const startsWith = (
  bytes: Uint8Array,
  signature: readonly number[],
  offset = 0,
) =>
  bytes.length >= offset + signature.length &&
  signature.every((byte, index) => bytes[offset + index] === byte);

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, Math.min(end, bytes.length)));

const uint16BE = (bytes: Uint8Array, offset: number) =>
  (bytes[offset] << 8) | bytes[offset + 1];

const uint32BE = (bytes: Uint8Array, offset: number) =>
  ((bytes[offset] << 24) >>> 0) +
  ((bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]);

const uint16LE = (bytes: Uint8Array, offset: number) =>
  bytes[offset] | (bytes[offset + 1] << 8);

const uint24LE = (bytes: Uint8Array, offset: number) =>
  bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);

const image = (
  contentType: LogoContentType,
  width: number,
  height: number,
): ImageFacts =>
  width > 0 && height > 0
    ? { contentType, height, kind: "image", width }
    : { kind: "unreadable" };

const readPng = (bytes: Uint8Array): ImageFacts => {
  // The signature, then the IHDR chunk's length, its name, then width and height.
  if (bytes.length < 24 || ascii(bytes, 12, 16) !== "IHDR") {
    return { kind: "unreadable" };
  }

  return image("image/png", uint32BE(bytes, 16), uint32BE(bytes, 20));
};

/**
 * The EXIF orientation of a JPEG's APP1 segment, or `1` (upright) when there
 * is none or it cannot be read.
 */
const readExifOrientation = (
  bytes: Uint8Array,
  segment: number,
  end: number,
) => {
  const tiff = segment + 10;

  if (ascii(bytes, segment + 4, segment + 8) !== "Exif" || tiff + 8 > end) {
    return 1;
  }

  const littleEndian = ascii(bytes, tiff, tiff + 2) === "II";
  const read16 = (offset: number) =>
    littleEndian ? uint16LE(bytes, offset) : uint16BE(bytes, offset);
  const read32 = (offset: number) =>
    littleEndian
      ? uint16LE(bytes, offset) + uint16LE(bytes, offset + 2) * 65_536
      : uint32BE(bytes, offset);
  const directory = tiff + read32(tiff + 4);

  if (directory + 2 > end) return 1;

  const entries = read16(directory);

  for (let index = 0; index < entries; index += 1) {
    const entry = directory + 2 + index * 12;

    if (entry + 12 > end) return 1;
    // Tag 0x0112 is the orientation; its value is a short in the first two bytes.
    if (read16(entry) === 0x0112) return read16(entry + 8);
  }

  return 1;
};

const readJpeg = (bytes: Uint8Array): ImageFacts => {
  let offset = 2;
  let orientation = 1;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return { kind: "unreadable" };

    const marker = bytes[offset + 1];

    // Fill bytes before a marker.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // Markers that carry no length.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    // The image data or its end came before any frame header.
    if (marker === 0xd9 || marker === 0xda) return { kind: "unreadable" };

    const length = uint16BE(bytes, offset + 2);
    const end = offset + 2 + length;

    if (length < 2 || end > bytes.length) return { kind: "unreadable" };

    if (marker === 0xe1) {
      orientation = readExifOrientation(bytes, offset, end);
    }

    // Start of frame: every SOFn except the DHT, JPG and DAC markers.
    const isFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (isFrame) {
      if (offset + 9 > bytes.length) return { kind: "unreadable" };

      const height = uint16BE(bytes, offset + 5);
      const width = uint16BE(bytes, offset + 7);

      // Orientations 5 to 8 turn the image a quarter, so the sides swap.
      return orientation >= 5 && orientation <= 8
        ? image("image/jpeg", height, width)
        : image("image/jpeg", width, height);
    }

    offset = end;
  }

  return { kind: "unreadable" };
};

const readWebp = (bytes: Uint8Array): ImageFacts => {
  const chunk = ascii(bytes, 12, 16);

  if (chunk === "VP8 ") {
    // A lossy frame: a three-byte start code, then 14-bit width and height.
    if (bytes.length < 30 || !startsWith(bytes, [0x9d, 0x01, 0x2a], 23)) {
      return { kind: "unreadable" };
    }

    return image(
      "image/webp",
      uint16LE(bytes, 26) & 0x3fff,
      uint16LE(bytes, 28) & 0x3fff,
    );
  }

  if (chunk === "VP8L") {
    // A lossless frame: a signature byte, then width and height minus one, 14 bits each.
    if (bytes.length < 25 || bytes[20] !== 0x2f) return { kind: "unreadable" };

    const [b0, b1, b2, b3] = [bytes[21], bytes[22], bytes[23], bytes[24]];

    return image(
      "image/webp",
      1 + (((b1 & 0x3f) << 8) | b0),
      1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)),
    );
  }

  if (chunk === "VP8X") {
    // An extended file: the canvas width and height minus one, 24 bits each.
    if (bytes.length < 30) return { kind: "unreadable" };

    return image(
      "image/webp",
      1 + uint24LE(bytes, 24),
      1 + uint24LE(bytes, 27),
    );
  }

  return { kind: "unreadable" };
};

const heicBrands = new Set([
  "heic",
  "heim",
  "heis",
  "heix",
  "hevc",
  "mif1",
  "msf1",
]);

/** A text file that starts like an SVG, after an optional byte order mark and spaces. */
const looksLikeSvg = (bytes: Uint8Array) => {
  const start = startsWith(bytes, [0xef, 0xbb, 0xbf]) ? 3 : 0;
  const text = ascii(bytes, start, start + 512)
    .trimStart()
    .toLowerCase();

  return text.startsWith("<svg") || text.startsWith("<?xml");
};

/**
 * Works out what a file is from its first bytes and image header.
 *
 * Never throws: a truncated, damaged or unknown file is `unreadable`.
 *
 * @param bytes - The whole file, or at least its first few kilobytes (a JPEG's
 *   frame header can sit after a large EXIF block, so pass the whole file
 *   when you have it).
 *
 * @example
 * readImageFacts(new Uint8Array(await file.arrayBuffer()));
 * // { contentType: "image/png", height: 300, kind: "image", width: 770 }
 */
export const readImageFacts = (bytes: Uint8Array): ImageFacts => {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return readPng(bytes);
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return readJpeg(bytes);
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return readWebp(bytes);
  }
  if (ascii(bytes, 0, 4) === "GIF8") return { kind: "other", label: "GIF" };
  if (ascii(bytes, 0, 5) === "%PDF-") return { kind: "other", label: "PDF" };
  if (ascii(bytes, 0, 2) === "BM") return { kind: "other", label: "BMP" };
  if (
    startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) ||
    startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])
  ) {
    return { kind: "other", label: "TIFF" };
  }
  if (ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);

    if (brand === "avif" || brand === "avis")
      return { kind: "other", label: "AVIF" };
    if (heicBrands.has(brand)) return { kind: "other", label: "HEIC" };
  }
  if (looksLikeSvg(bytes)) return { kind: "other", label: "SVG" };

  return { kind: "unreadable" };
};

/**
 * Why a logo file was refused.
 *
 * - `svg`: an SVG, refused because it can carry script.
 * - `type`: a recognised file of another type (`label`), or an unknown one.
 * - `tooLarge`: over {@link LOGO_MAX_BYTES}; `size` is the file's bytes.
 * - `tooManyPixels`: a side over {@link LOGO_MAX_SIDE}.
 * - `unreadable`: claims to be an image but its header could not be read.
 */
export type LogoRefusal =
  | { reason: "svg" }
  | { label?: OtherFileLabel; reason: "type" }
  | { reason: "tooLarge"; size: number }
  | { height: number; reason: "tooManyPixels"; width: number }
  | { reason: "unreadable" };

/** The outcome of {@link checkLogoFile}. */
export type LogoCheck =
  | { facts: Extract<ImageFacts, { kind: "image" }>; ok: true }
  | { ok: false; refusal: LogoRefusal };

/**
 * Decides whether a file may be used as a logo.
 *
 * Checks the size first (it needs no parsing), then the type, then the
 * pixel size, so a huge file is refused before any of it is read. Never throws.
 *
 * @param file.bytes - The file's bytes.
 * @param file.size - The file's size in bytes (the browser's `File.size`, or
 *   the upload's byte length).
 *
 * @example
 * const check = checkLogoFile({ bytes, size: file.size });
 * if (!check.ok) showRefusal(logoRefusalCopy(check.refusal));
 */
export const checkLogoFile = ({
  bytes,
  size,
}: {
  bytes: Uint8Array;
  size: number;
}): LogoCheck => {
  if (size > LOGO_MAX_BYTES) {
    return { ok: false, refusal: { reason: "tooLarge", size } };
  }

  const facts = readImageFacts(bytes);

  if (facts.kind === "other") {
    return {
      ok: false,
      refusal:
        facts.label === "SVG"
          ? { reason: "svg" }
          : { label: facts.label, reason: "type" },
    };
  }
  if (facts.kind === "unreadable") {
    return { ok: false, refusal: { reason: "unreadable" } };
  }
  if (facts.width > LOGO_MAX_SIDE || facts.height > LOGO_MAX_SIDE) {
    return {
      ok: false,
      refusal: {
        height: facts.height,
        reason: "tooManyPixels",
        width: facts.width,
      },
    };
  }

  return { facts, ok: true };
};
