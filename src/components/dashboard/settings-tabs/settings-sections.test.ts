import { describe, expect, it } from "vitest";

import { visibleSettingsSections } from "./settings-sections";

const sections = [
  "profile",
  "branding",
  "plan",
  "security",
  "notifications",
  "promotions",
].map((id) => ({ id }));
const ids = (flags: Parameters<typeof visibleSettingsSections>[1]) =>
  visibleSettingsSections(sections, flags).map((section) => section.id);

describe("visibleSettingsSections", () => {
  it("keeps the order with every flag on", () => {
    expect(
      ids({ brandingEnabled: true, pushNotificationsEnabled: true }),
    ).toEqual([
      "profile",
      "branding",
      "plan",
      "security",
      "notifications",
      "promotions",
    ]);
  });

  it("hides Branding while branding is off", () => {
    expect(
      ids({ brandingEnabled: false, pushNotificationsEnabled: true }),
    ).not.toContain("branding");
  });

  it("hides Notifications while push notifications are off", () => {
    expect(
      ids({ brandingEnabled: true, pushNotificationsEnabled: false }),
    ).toEqual(["profile", "branding", "plan", "security", "promotions"]);
  });
});
