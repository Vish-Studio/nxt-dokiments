import { describe, expect, it } from "vitest";

import { documentLogoAlt } from "./document-logo-alt";

describe("documentLogoAlt", () => {
  it("names the sender of a business document", () => {
    expect(documentLogoAlt("invoice", { fromName: "  Kestrel Studio " })).toBe(
      "Kestrel Studio logo",
    );
  });

  it("uses the disclosing party on an NDA", () => {
    expect(documentLogoAlt("nda", { partyOne: "Kestrel Ltd" })).toBe(
      "Kestrel Ltd logo",
    );
  });

  it("uses the person's name on a CV", () => {
    expect(
      documentLogoAlt("cv", { fromName: "Ignored", fullName: "Alex Morgan" }),
    ).toBe("Alex Morgan logo");
  });

  it("falls back to a generic label when there is no name", () => {
    expect(documentLogoAlt("invoice", { fromName: "   " })).toBe(
      "Company logo",
    );
    expect(documentLogoAlt("cv", {})).toBe("Company logo");
  });
});
