import { describe, expect, it } from "vitest";

import {
  formatReportedCount,
  isSuppressedCount,
  shareLookupSchema,
} from "@/lib/admin/sharing/share-privacy";

describe("formatReportedCount", () => {
  it("hides counts from 1 to 4", () => {
    expect(formatReportedCount(1)).toBe("Fewer than 5");
    expect(formatReportedCount(4)).toBe("Fewer than 5");
  });

  it("prints zero and counts of 5 or more", () => {
    expect(formatReportedCount(0)).toBe("0");
    expect(formatReportedCount(5)).toBe("5");
    expect(formatReportedCount(1946)).toBe("1,946");
  });
});

describe("isSuppressedCount", () => {
  it("matches the counts formatReportedCount hides", () => {
    expect([0, 1, 4, 5].map(isSuppressedCount)).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});

describe("shareLookupSchema", () => {
  it("accepts a share ID and a reason, trimming both", () => {
    expect(
      shareLookupSchema.parse({
        reason: "  Feedback 28/11  ",
        shareId: " sh_41Rk9PzQ ",
      }),
    ).toEqual({
      reason: "Feedback 28/11",
      shareId: "sh_41Rk9PzQ",
    });
  });

  it("rejects a missing reason", () => {
    expect(
      shareLookupSchema.safeParse({ reason: " ", shareId: "sh_41Rk9PzQ" })
        .success,
    ).toBe(false);
  });

  it("rejects IDs with other characters, such as a pasted link or email", () => {
    for (const shareId of [
      "https://dokiments.app/s/abc",
      "jo@harbour.test",
      "abc",
      "sh 41Rk9PzQ",
    ]) {
      expect(
        shareLookupSchema.safeParse({ reason: "Feedback 28/11", shareId })
          .success,
      ).toBe(false);
    }
  });
});
