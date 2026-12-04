import { describe, expect, it } from "vitest";

import { visibleLogo } from "./visible-logo";

const logo = {
  contentType: "image/png" as const,
  height: 10,
  path: `branding/u1/${"F".repeat(22)}.png`,
  url: `/logos/u1/${"F".repeat(22)}.png`,
  width: 10,
};

describe("visibleLogo", () => {
  it("draws the frozen logo unless the owner hid it", () => {
    expect(visibleLogo({ branding: { logo } })).toBe(logo);
    expect(visibleLogo({ branding: { logo }, showLogo: true })).toBe(logo);
    expect(
      visibleLogo({ branding: { logo }, showLogo: false }),
    ).toBeUndefined();
  });

  it("has nothing to draw without a frozen logo", () => {
    expect(visibleLogo({})).toBeUndefined();
  });
});
