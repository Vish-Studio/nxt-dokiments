import { describe, expect, it } from "vitest";

import { describeScheduledInvoiceRun } from "@/lib/admin/audit/describe-scheduled-run";
import type { DueRunResult } from "@/lib/invoices/run-due-invoices";

const sent = (
  overrides: Partial<Extract<DueRunResult, { status: "sent" }>> = {},
): DueRunResult => ({
  failed: 0,
  issueDay: "2026-12-01",
  needsReview: 0,
  remaining: 0,
  runId: "run_dec",
  sent: 12,
  skipped: 0,
  status: "sent",
  total: 12,
  undeliverable: 0,
  ...overrides,
});

describe("describeScheduledInvoiceRun", () => {
  it("reports a clean run as a count and targets the run ID", () => {
    expect(describeScheduledInvoiceRun(sent())).toEqual({
      action: "Scheduled invoice run: 12 sent",
      target: "run_dec",
    });
  });

  it("adds only the problems that happened", () => {
    expect(
      describeScheduledInvoiceRun(
        sent({ failed: 1, needsReview: 2, remaining: 3 }),
      ).action,
    ).toBe(
      "Scheduled invoice run: 12 sent, 1 failed, 2 to review, 3 not reached",
    );
  });

  it("reports a run that errored without any provider text", () => {
    expect(
      describeScheduledInvoiceRun({ runId: "run_dec", status: "error" }),
    ).toEqual({
      action: "Scheduled invoice run: stopped with an error",
      target: "run_dec",
    });
  });

  it("always starts with the words the rules accept and fits their limit", () => {
    const longest = describeScheduledInvoiceRun(
      sent({
        failed: 99999,
        needsReview: 99999,
        remaining: 99999,
        sent: 99999,
      }),
    ).action;

    expect(longest.startsWith("Scheduled invoice run")).toBe(true);
    expect(longest.length).toBeLessThanOrEqual(120);
  });
});
