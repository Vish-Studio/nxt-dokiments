import { describe, expect, it } from "vitest";

import { logoCardState } from "./logo-card-state";

const logo = {
  contentType: "image/png" as const,
  height: 300,
  path: "branding/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
  url: "/logos/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
  width: 770,
};
const withLogo = { logo, updatedAt: 1 };
const noLogo = { updatedAt: 0 };
const refused = {
  kind: "refusal" as const,
  refusal: { reason: "svg" as const },
};

describe("logoCardState", () => {
  it("is loading before the first answer, keeping any alert", () => {
    expect(
      logoCardState({ alert: null, branding: undefined, isUploading: false }),
    ).toEqual({ alert: null, view: "loading" });
  });

  it("shows the load failure when the first load fails", () => {
    expect(
      logoCardState({
        alert: null,
        branding: undefined,
        isLoadError: true,
        isUploading: false,
      }),
    ).toEqual({ alert: { kind: "loadFailed" }, view: "loading" });
  });

  it("shows the drop zone without a logo and the previews with one", () => {
    expect(
      logoCardState({ alert: null, branding: noLogo, isUploading: false }).view,
    ).toBe("empty");
    expect(
      logoCardState({ alert: null, branding: withLogo, isUploading: false })
        .view,
    ).toBe("hasLogo");
  });

  it("uploads in the drop zone the first time and over the old logo after", () => {
    expect(
      logoCardState({ alert: null, branding: noLogo, isUploading: true }).view,
    ).toBe("uploading");
    expect(
      logoCardState({ alert: null, branding: withLogo, isUploading: true })
        .view,
    ).toBe("replacing");
  });

  it("keeps the previous view under a refusal or a failed remove", () => {
    expect(
      logoCardState({ alert: refused, branding: noLogo, isUploading: false }),
    ).toEqual({ alert: refused, view: "empty" });
    expect(
      logoCardState({
        alert: { kind: "removeFailed" },
        branding: withLogo,
        isUploading: false,
      }),
    ).toEqual({ alert: { kind: "removeFailed" }, view: "hasLogo" });
  });

  it("hides the alert while a new upload runs", () => {
    expect(
      logoCardState({ alert: refused, branding: withLogo, isUploading: true })
        .alert,
    ).toBeNull();
  });
});
