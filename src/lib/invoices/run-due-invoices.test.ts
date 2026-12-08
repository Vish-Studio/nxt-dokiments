import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createInvoiceRun,
  type InvoiceRun,
} from "@/lib/admin/invoices/subscriber-invoice";

const mocks = vi.hoisted(() => ({
  listInvoiceRuns: vi.fn(),
  listUserAccounts: vi.fn(),
  sendInvoiceRun: vi.fn(),
}));

vi.mock("@/lib/firebase/server-invoice-runs", () => ({
  listInvoiceRuns: mocks.listInvoiceRuns,
}));
vi.mock("@/lib/firebase/server-admin-portal", () => ({
  listUserAccounts: mocks.listUserAccounts,
}));
vi.mock("@/lib/invoices/send-invoice-run", () => ({
  sendInvoiceRun: mocks.sendInvoiceRun,
}));

const { runDueInvoiceRuns } = await import("@/lib/invoices/run-due-invoices");

const run = (changes: Partial<InvoiceRun>): InvoiceRun => ({
  ...createInvoiceRun(0),
  name: "Run",
  startsOn: "2026-09-01",
  state: "published",
  ...changes,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listUserAccounts.mockResolvedValue([]);
  mocks.sendInvoiceRun.mockResolvedValue({
    failed: 0,
    issueDay: "2026-12-01",
    needsReview: 0,
    remaining: 0,
    sent: 3,
    skipped: 0,
    total: 3,
    undeliverable: 0,
  });
});

describe("runDueInvoiceRuns", () => {
  it("sends only the runs that owe an issue day", async () => {
    mocks.listInvoiceRuns.mockResolvedValue([
      run({ id: "due", lastIssueDay: "2026-11-01" }),
      run({ id: "done", lastIssueDay: "2026-12-01" }),
      run({ id: "draft", state: "draft" }),
      run({ id: "now", schedule: "now" }),
    ]);

    const results = await runDueInvoiceRuns({
      idToken: "t",
      today: "2026-12-01",
    });

    expect(results).toEqual([
      {
        failed: 0,
        issueDay: "2026-12-01",
        needsReview: 0,
        remaining: 0,
        runId: "due",
        sent: 3,
        skipped: 0,
        status: "sent",
        total: 3,
        undeliverable: 0,
      },
    ]);
    expect(mocks.sendInvoiceRun).toHaveBeenCalledWith(
      expect.objectContaining({ issueDay: "2026-12-01", idToken: "t" }),
    );
  });

  it("does not read accounts when nothing is due", async () => {
    mocks.listInvoiceRuns.mockResolvedValue([
      run({ id: "done", lastIssueDay: "2026-12-01" }),
    ]);

    expect(
      await runDueInvoiceRuns({ idToken: "t", today: "2026-12-01" }),
    ).toEqual([]);
    expect(mocks.listUserAccounts).not.toHaveBeenCalled();
  });

  it("reports a run that fails and still sends the others", async () => {
    mocks.listInvoiceRuns.mockResolvedValue([
      run({ id: "broken", lastIssueDay: "2026-11-01" }),
      run({ id: "fine", lastIssueDay: "2026-11-01" }),
    ]);
    mocks.sendInvoiceRun.mockRejectedValueOnce(new Error("Firestore down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const results = await runDueInvoiceRuns({
      idToken: "t",
      today: "2026-12-01",
    });

    expect(results.map((result) => [result.runId, result.status])).toEqual([
      ["broken", "error"],
      ["fine", "sent"],
    ]);
  });
});
