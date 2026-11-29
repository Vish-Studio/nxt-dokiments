import { describe, expect, it } from "vitest";

import { formatLogoFacts } from "./logo-facts";

const logo = {
  contentType: "image/png" as const,
  height: 300,
  path: "branding/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
  url: "/logos/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
  width: 770,
};

describe("formatLogoFacts", () => {
  it("gives the pixel size, kilobytes and the day it was added", () => {
    expect(
      formatLogoFacts(logo, {
        name: "kestrel.png",
        sizeBytes: 20_480,
        uploadedAt: new Date(2026, 10, 29, 12).getTime(),
      }),
    ).toBe("770 × 300 px · 20 KB · added 29/11/26");
  });

  it("groups thousands and never shows 0 KB", () => {
    expect(
      formatLogoFacts(
        { ...logo, height: 2000, width: 1500 },
        {
          name: "a.png",
          sizeBytes: 300,
          uploadedAt: new Date(2026, 0, 2, 12).getTime(),
        },
      ),
    ).toBe("1,500 × 2,000 px · 1 KB · added 02/01/26");
  });

  it("shows only the pixel size without file facts", () => {
    expect(formatLogoFacts(logo, undefined)).toBe("770 × 300 px");
  });
});
