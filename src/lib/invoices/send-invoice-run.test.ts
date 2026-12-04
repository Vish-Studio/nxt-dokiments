import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createInvoiceRun,
  type InvoiceRun,
} from "@/lib/admin/invoices/subscriber-invoice";
import type { AdminUserAccount } from "@/types/admin";

const mocks = vi.hoisted(() => ({
  claimInvoiceSend: vi.fn(),
  markInvoiceRunSent: vi.fn(),
  sendEmail: vi.fn(),
  settleInvoiceSend: vi.fn(),
}));

vi.mock("@/lib/firebase/server-invoice-runs", () => ({
  claimInvoiceSend: mocks.claimInvoiceSend,
  markInvoiceRunSent: mocks.markInvoiceRunSent,
  settleInvoiceSend: mocks.settleInvoiceSend,
}));
vi.mock("@/lib/email/send-email", () => ({ sendEmail: mocks.sendEmail }));

const { sendInvoiceRun } = await import("@/lib/invoices/send-invoice-run");

const account = (
  uid: string,
  role: AdminUserAccount["role"],
): AdminUserAccount => ({
  createdAt: 0,
  displayName: `User ${uid}`,
  email: `${uid}@x.test`,
  provider: "password",
  role,
  uid,
  updatedAt: 0,
});

const accounts = [
  account("a", "silver"),
  account("b", "gold"),
  account("c", "free"),
];

const run: InvoiceRun = {
  ...createInvoiceRun(0),
  id: "run_1",
  lastIssueDay: "2026-11-01",
  name: "Monthly",
  sentCount: 10,
  startsOn: "2026-09-01",
  state: "published",
};

const send = (overrides: Partial<Parameters<typeof sendInvoiceRun>[0]> = {}) =>
  sendInvoiceRun({
    accounts,
    gapMs: 0,
    idToken: "t",
    issueDay: "2026-12-01",
    run,
    ...overrides,
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.claimInvoiceSend.mockImplementation(
    async (
      _run: string,
      _day: string,
      _uid: string,
      invoice: { number: string },
    ) => ({
      invoiceNumber: invoice.number,
      kind: "send",
    }),
  );
  mocks.sendEmail.mockResolvedValue({ id: "email", ok: true });
});

describe("sendInvoiceRun", () => {
  it("emails each monthly subscriber once and records the day", async () => {
    const summary = await send();

    expect(summary).toEqual({
      failed: 0,
      issueDay: "2026-12-01",
      needsReview: 0,
      remaining: 0,
      sent: 2,
      skipped: 0,
      total: 2,
      undeliverable: 0,
    });
    expect(mocks.sendEmail.mock.calls.map(([input]) => input.to)).toEqual([
      "a@x.test",
      "b@x.test",
    ]);
    expect(mocks.claimInvoiceSend.mock.calls[0][3]).toMatchObject({
      amount: "$12.00",
      plan: "silver",
    });
    expect(mocks.sendEmail.mock.calls[0][0].idempotencyKey).toMatch(
      /^invoice-[0-9a-f]{64}$/,
    );
    expect(mocks.settleInvoiceSend).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01",
      "a",
      "sent",
      "t",
    );
    expect(mocks.markInvoiceRunSent).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01",
      2,
      "t",
    );
  });

  it("uses the invoice number stored on a retried claim", async () => {
    mocks.claimInvoiceSend.mockResolvedValueOnce({
      invoiceNumber: "DOK-202612-STORED01",
      kind: "send",
    });

    await send();

    expect(mocks.sendEmail.mock.calls[0][0].subject).toContain(
      "DOK-202612-STORED01",
    );
  });

  it("never resends an invoice another call holds, and reports stuck ones", async () => {
    mocks.claimInvoiceSend
      .mockResolvedValueOnce({ kind: "skip", reason: "in-progress" })
      .mockResolvedValueOnce({ kind: "skip", reason: "needs-review" });

    const summary = await send();

    expect(summary).toMatchObject({ needsReview: 1, sent: 0, skipped: 1 });
    expect(mocks.sendEmail).not.toHaveBeenCalled();
    expect(mocks.markInvoiceRunSent).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01",
      0,
      "t",
    );
  });

  it("keeps the day open when an email fails, so the next send retries it", async () => {
    mocks.sendEmail.mockResolvedValueOnce({
      ok: false,
      reason: "provider-error",
    });

    const summary = await send();

    expect(summary).toMatchObject({ failed: 1, sent: 1 });
    expect(mocks.settleInvoiceSend).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01",
      "a",
      "failed",
      "t",
    );
    expect(mocks.markInvoiceRunSent).toHaveBeenCalledWith(
      "run_1",
      null,
      1,
      "t",
    );
  });

  it("treats blocked and invalid addresses as final, so the day still closes", async () => {
    mocks.sendEmail
      .mockResolvedValueOnce({ ok: false, reason: "blocked" })
      .mockResolvedValueOnce({ ok: false, reason: "invalid-recipient" });

    const summary = await send();

    expect(summary).toMatchObject({ failed: 0, undeliverable: 2 });
    expect(mocks.settleInvoiceSend).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01",
      "a",
      "undeliverable",
      "t",
    );
    expect(mocks.markInvoiceRunSent).toHaveBeenCalledWith(
      "run_1",
      "2026-12-01",
      0,
      "t",
    );
  });

  it("stops between emails when the time budget runs out", async () => {
    let now = 0;
    mocks.sendEmail.mockImplementation(async () => {
      now += 1_000;
      return { id: "email", ok: true };
    });

    const summary = await send({ budgetMs: 1_000, clock: () => now });

    expect(summary).toMatchObject({ remaining: 1, sent: 1 });
    expect(mocks.markInvoiceRunSent).toHaveBeenCalledWith(
      "run_1",
      null,
      1,
      "t",
    );
  });

  it("refuses a run whose template no longer exists", async () => {
    await expect(send({ run: { ...run, templateId: "gone" } })).rejects.toThrow(
      /template/,
    );
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});
