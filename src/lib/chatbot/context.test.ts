import { describe, expect, it } from "vitest";

import { getStarterIntentIds, isChatbotHidden } from "./context";
import { buildChatIntents } from "./intents";

describe("isChatbotHidden", () => {
  it.each([
    "/",
    "/features",
    "/templates",
    "/for-students",
    "/for-companies",
    "/invoice-maker-mauritius",
    "/privacy",
    "/terms",
    "/cookies",
  ])("shows on the marketing page %s", (pathname) => {
    expect(isChatbotHidden(pathname)).toBe(false);
  });

  it.each([
    "/dashboard",
    "/my-documents",
    "/my-documents/companies/acme",
    "/my-templates",
    "/my-clients",
    "/marketplace",
    "/subscription",
    "/settings",
    "/admin",
    "/admin/users",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/shared/token",
    "/my-documents/shared/abc",
    "/offline",
    "/cms-preview/home",
  ])("hides on %s", (pathname) => {
    expect(isChatbotHidden(pathname)).toBe(true);
  });
});

describe("getStarterIntentIds", () => {
  it("asks visitors the pre-sign-up questions", () => {
    expect(
      getStarterIntentIds({ sharingEnabled: true, signedIn: false }),
    ).toEqual(["about", "create-invoice", "plans"]);
  });

  it("only offers signing while sharing is on", () => {
    expect(
      getStarterIntentIds({
        sharingEnabled: true,
        signedIn: true,
      }),
    ).toContain("sign-document");
    expect(
      getStarterIntentIds({
        sharingEnabled: false,
        signedIn: true,
      }),
    ).not.toContain("sign-document");
  });

  it("only returns intents that exist", () => {
    const ids = new Set(
      buildChatIntents({ sharingEnabled: true }).map((intent) => intent.id),
    );

    for (const sharingEnabled of [true, false]) {
      for (const signedIn of [true, false]) {
        for (const id of getStarterIntentIds({ sharingEnabled, signedIn })) {
          expect(ids).toContain(id);
        }
      }
    }
  });
});
