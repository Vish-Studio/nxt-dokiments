import { describe, expect, it } from "vitest";

import { editorLogo } from "./editor-logo";

const logo = (id: string) => ({
  contentType: "image/png" as const,
  height: 10,
  path: `branding/u1/${id}.png`,
  url: `/logos/u1/${id}.png`,
  width: 10,
});
const current = logo("C".repeat(22));
const frozen = logo("F".repeat(22));

describe("editorLogo", () => {
  it("shows an open document's own logo, or none, never the current one", () => {
    const base = {
      brandingEnabled: true,
      currentLogo: current,
      duplicateSource: null,
    };

    expect(
      editorLogo({ ...base, activeDocument: { branding: { logo: frozen } } }),
    ).toBe(frozen);
    expect(editorLogo({ ...base, activeDocument: {} })).toBeUndefined();
  });

  it("shows a duplicate's source logo, not the current one", () => {
    expect(
      editorLogo({
        activeDocument: null,
        brandingEnabled: true,
        currentLogo: current,
        duplicateSource: { branding: { logo: frozen } },
      }),
    ).toBe(frozen);
  });

  it("shows the current logo on a new draft only while branding is on", () => {
    const draft = {
      activeDocument: null,
      currentLogo: current,
      duplicateSource: null,
    };

    expect(editorLogo({ ...draft, brandingEnabled: true })).toBe(current);
    expect(editorLogo({ ...draft, brandingEnabled: false })).toBeUndefined();
  });
});
