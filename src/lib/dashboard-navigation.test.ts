import { describe, expect, it } from "vitest";

import { adminNavigationSections } from "@/lib/dashboard-navigation";

const groups = () =>
  Object.fromEntries(
    adminNavigationSections.map((section) => [
      section.label ?? "top",
      section.items.map((item) => item.label),
    ]),
  );

describe("adminNavigationSections", () => {
  it("groups the admin pages in this order", () => {
    const { People, ...rest } = groups();

    // Sharing only shows while document sharing is on.
    expect(People.filter((label) => label !== "Sharing")).toEqual([
      "Users",
      "Invoices",
      "Documents",
    ]);
    expect(rest).toEqual({
      Content: ["Templates", "Marketplace banner", "Plans"],
      Engagement: ["Feedback", "Newsletter", "Promotions", "Notifications"],
      Platform: ["System", "Audit log"],
      top: ["Overview"],
    });
  });

  it("lists each admin page once", () => {
    const hrefs = adminNavigationSections.flatMap((section) =>
      section.items.map((item) => item.href),
    );
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});
