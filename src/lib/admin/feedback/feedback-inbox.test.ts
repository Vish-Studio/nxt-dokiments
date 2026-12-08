import { describe, expect, it } from "vitest";

import {
  countFeedbackSince,
  filterFeedback,
} from "@/lib/admin/feedback/feedback-inbox";
import type { FeedbackEntry } from "@/types/feedback";

const entry = (changes: Partial<FeedbackEntry>): FeedbackEntry => ({
  createdAt: 0,
  displayName: "Maya Laurent",
  email: "maya@laurent.test",
  id: "f",
  message: "Lovely CV styles",
  path: "/marketplace",
  type: "feedback",
  uid: "u_1",
  ...changes,
});

const entries = [
  entry({ createdAt: 1, id: "old" }),
  entry({
    createdAt: 3,
    displayName: "Daniel Okafor",
    id: "pdf",
    message: "PDF cuts off",
    type: "problem",
  }),
  entry({
    createdAt: 2,
    email: "priya@nair.test",
    id: "vat",
    message: "VAT field please",
  }),
];

describe("filterFeedback", () => {
  it("sorts newest first by default and oldest first on request", () => {
    expect(
      filterFeedback(entries, { query: "", sort: "newest", type: "all" }).map(
        (e) => e.id,
      ),
    ).toEqual(["pdf", "vat", "old"]);
    expect(
      filterFeedback(entries, { query: "", sort: "oldest", type: "all" }).map(
        (e) => e.id,
      ),
    ).toEqual(["old", "vat", "pdf"]);
  });

  it("filters by type", () => {
    expect(
      filterFeedback(entries, {
        query: "",
        sort: "newest",
        type: "problem",
      }).map((e) => e.id),
    ).toEqual(["pdf"]);
  });

  it("searches message, name and email, ignoring case", () => {
    expect(
      filterFeedback(entries, {
        query: "pdf",
        sort: "newest",
        type: "all",
      }).map((e) => e.id),
    ).toEqual(["pdf"]);
    expect(
      filterFeedback(entries, {
        query: "OKAFOR",
        sort: "newest",
        type: "all",
      }).map((e) => e.id),
    ).toEqual(["pdf"]);
    expect(
      filterFeedback(entries, {
        query: "nair.test",
        sort: "newest",
        type: "all",
      }).map((e) => e.id),
    ).toEqual(["vat"]);
  });

  it("does not change the list it was given", () => {
    const copy = [...entries];
    filterFeedback(entries, { query: "", sort: "oldest", type: "all" });
    expect(entries).toEqual(copy);
  });
});

describe("countFeedbackSince", () => {
  it("counts messages at or after the moment", () => {
    expect(countFeedbackSince(entries, 2)).toBe(2);
  });
});
