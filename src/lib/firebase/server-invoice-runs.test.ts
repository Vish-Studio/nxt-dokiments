import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createFirestoreDocument: vi.fn(),
  getFirestoreDocument: vi.fn(),
  incrementFirestoreField: vi.fn(),
  listFirestoreCollection: vi.fn(),
  patchFirestoreDocument: vi.fn(),
  patchFirestoreDocumentIfUnchanged: vi.fn(),
}));

vi.mock("@/lib/firebase/server-firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/firebase/server-firestore")>()),
  createFirestoreDocument: mocks.createFirestoreDocument,
  getFirestoreDocument: mocks.getFirestoreDocument,
  incrementFirestoreField: mocks.incrementFirestoreField,
  listFirestoreCollection: mocks.listFirestoreCollection,
  patchFirestoreDocument: mocks.patchFirestoreDocument,
  patchFirestoreDocumentIfUnchanged: mocks.patchFirestoreDocumentIfUnchanged,
}));

const { FirestorePermissionDeniedError } =
  await import("@/lib/firebase/server-firestore");
const {
  claimInvoiceSend,
  INVOICE_CLAIM_LEASE_MS,
  listInvoiceRecords,
  markInvoiceRunSent,
  MAX_INVOICE_SEND_ATTEMPTS,
  setInvoicePayment,
  settleInvoiceSend,
} = await import("@/lib/firebase/server-invoice-runs");

const NOW = Date.parse("2026-12-01T06:00:00Z");

/** A stored send record as Firestore returns it. */
const record = (fields: {
  attempts?: number;
  claimedAt?: number;
  invoiceNumber?: string;
  status: string;
}) => ({
  fields: {
    ...(fields.attempts === undefined
      ? {}
      : { attempts: { integerValue: String(fields.attempts) } }),
    ...(fields.claimedAt === undefined
      ? {}
      : {
          claimedAt: {
            timestampValue: new Date(fields.claimedAt).toISOString(),
          },
        }),
    invoiceNumber: {
      stringValue: fields.invoiceNumber ?? "DOK-202612-STORED01",
    },
    status: { stringValue: fields.status },
  },
  updateTime: "2026-12-01T05:00:00.000000Z",
});

const claim = () =>
  claimInvoiceSend(
    "run_1",
    "2026-12-01",
    "u_1",
    { amount: "$12.00", number: "DOK-202612-NEW00001", plan: "silver" },
    "t",
    NOW,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createFirestoreDocument.mockResolvedValue(null);
});

describe("claimInvoiceSend", () => {
  it("sends when it creates the claim, named after the day and account", async () => {
    mocks.createFirestoreDocument.mockResolvedValue({ fields: {} });

    expect(await claim()).toEqual({
      invoiceNumber: "DOK-202612-NEW00001",
      kind: "send",
    });
    expect(mocks.createFirestoreDocument.mock.calls[0][0]).toBe(
      "invoiceRuns/run_1/sends/2026-12-01_u_1",
    );
    expect(mocks.createFirestoreDocument.mock.calls[0][1]).toMatchObject({
      amount: { stringValue: "$12.00" },
      plan: { stringValue: "silver" },
    });
  });

  it("skips a record that is already sent or undeliverable", async () => {
    mocks.getFirestoreDocument.mockResolvedValueOnce(
      record({ status: "sent" }),
    );
    expect(await claim()).toEqual({ kind: "skip", reason: "sent" });

    mocks.getFirestoreDocument.mockResolvedValueOnce(
      record({ status: "undeliverable" }),
    );
    expect(await claim()).toEqual({ kind: "skip", reason: "undeliverable" });
  });

  it("never resends a pending claim: in progress while fresh, for review once stale", async () => {
    mocks.getFirestoreDocument.mockResolvedValueOnce(
      record({ claimedAt: NOW - 60_000, status: "pending" }),
    );
    expect(await claim()).toEqual({ kind: "skip", reason: "in-progress" });

    mocks.getFirestoreDocument.mockResolvedValueOnce(
      record({
        claimedAt: NOW - INVOICE_CLAIM_LEASE_MS - 1,
        status: "pending",
      }),
    );
    expect(await claim()).toEqual({ kind: "skip", reason: "needs-review" });
    expect(mocks.patchFirestoreDocumentIfUnchanged).not.toHaveBeenCalled();
  });

  it("retakes a failed record only if nobody wrote it since, keeping its number", async () => {
    mocks.getFirestoreDocument.mockResolvedValue(
      record({ attempts: 1, status: "failed" }),
    );
    mocks.patchFirestoreDocumentIfUnchanged.mockResolvedValueOnce({
      fields: {},
    });

    expect(await claim()).toEqual({
      invoiceNumber: "DOK-202612-STORED01",
      kind: "send",
    });
    expect(mocks.patchFirestoreDocumentIfUnchanged).toHaveBeenCalledWith(
      "invoiceRuns/run_1/sends/2026-12-01_u_1",
      expect.objectContaining({ attempts: { integerValue: "2" } }),
      "t",
      ["attempts", "claimedAt", "status"],
      "2026-12-01T05:00:00.000000Z",
    );

    mocks.patchFirestoreDocumentIfUnchanged.mockResolvedValueOnce(null);
    expect(await claim()).toEqual({ kind: "skip", reason: "in-progress" });
  });

  it("leaves a record out of attempts for review", async () => {
    mocks.getFirestoreDocument.mockResolvedValue(
      record({ attempts: MAX_INVOICE_SEND_ATTEMPTS, status: "failed" }),
    );

    expect(await claim()).toEqual({ kind: "skip", reason: "needs-review" });
    expect(mocks.patchFirestoreDocumentIfUnchanged).not.toHaveBeenCalled();
  });
});

describe("settleInvoiceSend", () => {
  it("leaves a record another send already settled", async () => {
    mocks.patchFirestoreDocument.mockRejectedValue(
      new FirestorePermissionDeniedError("denied"),
    );
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(
      settleInvoiceSend("run_1", "2026-12-01", "u_1", "sent", "t"),
    ).resolves.toBeUndefined();
  });

  it("still reports any other failure", async () => {
    mocks.patchFirestoreDocument.mockRejectedValue(new Error("Firestore down"));

    await expect(
      settleInvoiceSend("run_1", "2026-12-01", "u_1", "sent", "t"),
    ).rejects.toThrow("Firestore down");
  });
});

describe("markInvoiceRunSent", () => {
  it("adds to sentCount atomically and records the day only when given", async () => {
    await markInvoiceRunSent("run_1", "2026-12-01", 3, "t");
    expect(mocks.incrementFirestoreField).toHaveBeenCalledWith(
      "invoiceRuns/run_1",
      "sentCount",
      3,
      expect.objectContaining({ lastIssueDay: { stringValue: "2026-12-01" } }),
      "t",
    );

    await markInvoiceRunSent("run_1", null, 1, "t");
    expect(mocks.incrementFirestoreField.mock.calls[1][3]).not.toHaveProperty(
      "lastIssueDay",
    );
  });
});

describe("listInvoiceRecords", () => {
  const stored = (uid: string, issueDay: string, fields = {}) => ({
    fields: {
      invoiceNumber: { stringValue: `N-${issueDay}` },
      issueDay: { stringValue: issueDay },
      status: { stringValue: "sent" },
      uid: { stringValue: uid },
      ...fields,
    },
  });

  it("merges every run's sends, newest first, for one account when asked", async () => {
    mocks.listFirestoreCollection.mockImplementation(async (path: string) =>
      path === "invoiceRuns/run_a/sends"
        ? [stored("u_1", "2026-10-01"), stored("u_2", "2026-12-01")]
        : [stored("u_1", "2026-12-01", { amount: { stringValue: "$12.00" } })],
    );

    const all = await listInvoiceRecords(["run_a", "run_b"], "t");
    expect(all.map((item) => [item.runId, item.issueDay])).toEqual([
      ["run_a", "2026-12-01"],
      ["run_b", "2026-12-01"],
      ["run_a", "2026-10-01"],
    ]);

    const mine = await listInvoiceRecords(["run_a", "run_b"], "t", "u_1");
    expect(mine).toEqual([
      expect.objectContaining({ amount: "$12.00", runId: "run_b" }),
      expect.objectContaining({ amount: "", plan: "", runId: "run_a" }),
    ]);
  });
});

describe("setInvoicePayment", () => {
  const path = "invoiceRuns/run_1/sends/2026-12-01_u_1";

  it("marks a sent invoice paid by the caller, with the note", async () => {
    mocks.getFirestoreDocument.mockResolvedValue(record({ status: "sent" }));
    mocks.patchFirestoreDocument.mockImplementation(
      async (_path: string, fields: object) => ({
        fields: { ...record({ status: "sent" }).fields, ...fields },
      }),
    );

    const result = await setInvoicePayment(
      "run_1",
      "2026-12-01_u_1",
      { note: "MCB ref 4471" },
      "u_admin",
      "t",
    );

    expect(mocks.patchFirestoreDocument).toHaveBeenCalledWith(
      path,
      expect.objectContaining({
        paidBy: { stringValue: "u_admin" },
        paymentNote: { stringValue: "MCB ref 4471" },
      }),
      "t",
      ["paidAt", "paidBy", "paymentNote"],
    );
    expect(result).toMatchObject({
      invoice: { paidBy: "u_admin", paymentNote: "MCB ref 4471" },
      kind: "updated",
    });
  });

  it("clears all three fields to mark it unpaid", async () => {
    mocks.getFirestoreDocument.mockResolvedValue(record({ status: "sent" }));
    mocks.patchFirestoreDocument.mockResolvedValue(record({ status: "sent" }));

    const result = await setInvoicePayment(
      "run_1",
      "2026-12-01_u_1",
      null,
      "u_admin",
      "t",
    );

    expect(mocks.patchFirestoreDocument).toHaveBeenCalledWith(path, {}, "t", [
      "paidAt",
      "paidBy",
      "paymentNote",
    ]);
    expect(result).toMatchObject({
      invoice: { paidAt: null },
      kind: "updated",
    });
  });

  it("refuses a missing invoice and one that never went out", async () => {
    mocks.getFirestoreDocument.mockResolvedValueOnce(null);
    expect(
      await setInvoicePayment("run_1", "x", { note: "" }, "u_admin", "t"),
    ).toEqual({ kind: "not-found" });

    mocks.getFirestoreDocument.mockResolvedValueOnce(
      record({ status: "failed" }),
    );
    expect(
      await setInvoicePayment("run_1", "x", { note: "" }, "u_admin", "t"),
    ).toEqual({ kind: "not-sent" });
    expect(mocks.patchFirestoreDocument).not.toHaveBeenCalled();
  });
});
