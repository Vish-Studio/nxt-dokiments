import { describe, expect, it } from "vitest";

import {
  createPromoCampaign,
  getCampaignStatus,
  makeCampaignId,
  type PromoCampaign,
  validatePromoCampaign,
} from "@/lib/admin/promotions/promo-campaign";

const valid = (changes: Partial<PromoCampaign> = {}): PromoCampaign => ({
  ...createPromoCampaign("year-end-k3x9", 0),
  code: "YEAREND26",
  description: "Invoice templates free until the new year.",
  label: "Year-end invoicing",
  offer: "Silver free for 1 month",
  ...changes,
});

describe("validatePromoCampaign", () => {
  it("accepts a complete campaign", () => {
    expect(validatePromoCampaign(valid(), [])).toEqual({});
  });

  it("asks for every required field", () => {
    expect(
      Object.keys(
        validatePromoCampaign(createPromoCampaign("x", 0), []),
      ).sort(),
    ).toEqual(["code", "description", "label", "offer"]);
  });

  it("rejects a code another campaign uses, ignoring case and spaces", () => {
    const other = valid({ code: "year end26", id: "other" });
    expect(validatePromoCampaign(valid(), [other]).code).toBe(
      "This code is already in use.",
    );
  });

  it("allows the campaign's own code when editing it", () => {
    expect(validatePromoCampaign(valid(), [valid()])).toEqual({});
  });

  it("rejects codes with other characters or the wrong length", () => {
    expect(validatePromoCampaign(valid({ code: "YEAR END" }), []).code).toMatch(
      /letters/,
    );
    expect(validatePromoCampaign(valid({ code: "ABC" }), []).code).toMatch(
      /4 to 24/,
    );
  });

  it("rejects a cap that isn't a whole number from 1", () => {
    for (const maxRedemptions of [0, -3, 2.5]) {
      expect(
        validatePromoCampaign(valid({ maxRedemptions }), []).maxRedemptions,
      ).toBeDefined();
    }
    expect(validatePromoCampaign(valid({ maxRedemptions: 500 }), [])).toEqual(
      {},
    );
  });

  it("rejects an end before the start", () => {
    expect(
      validatePromoCampaign(
        valid({ endsOn: "2026-12-01", startsOn: "2026-12-15" }),
        [],
      ).endsOn,
    ).toBeDefined();
  });
});

describe("getCampaignStatus", () => {
  it("follows the state and dates", () => {
    expect(getCampaignStatus(valid(), "2026-12-01")).toBe("draft");
    expect(
      getCampaignStatus(
        valid({ startsOn: "2026-12-15", state: "published" }),
        "2026-12-01",
      ),
    ).toBe("scheduled");
    expect(getCampaignStatus(valid({ state: "published" }), "2026-12-01")).toBe(
      "live",
    );
    expect(
      getCampaignStatus(
        valid({ endsOn: "2026-11-30", state: "published" }),
        "2026-12-01",
      ),
    ).toBe("ended");
  });
});

describe("makeCampaignId", () => {
  it("slugs the name and adds the suffix", () => {
    expect(makeCampaignId("Year-end invoicing!", "k3x9")).toBe(
      "year-end-invoicing-k3x9",
    );
    expect(makeCampaignId("  ", "k3x9")).toBe("campaign-k3x9");
  });
});
