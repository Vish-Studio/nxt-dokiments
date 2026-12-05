import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthenticatedSession } from "@/lib/api/with-session";
import {
  AUDIT_PAGE_SIZE,
  listAuditEntries,
  recordAdminAction,
  recordScheduledInvoiceRuns,
} from "@/lib/firebase/server-admin-audit";
import type { DueRunResult } from "@/lib/invoices/run-due-invoices";

const firestore = vi.hoisted(() => ({
  createFirestoreDocument: vi.fn(),
  runFirestoreQuery: vi.fn(),
}));

vi.mock("@/lib/firebase/server-firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/firebase/server-firestore")>()),
  ...firestore,
}));

const session = {
  idToken: "token",
  user: {
    displayName: "Anthony",
    email: "anthony@dokiments.test",
    uid: "u_admin",
  },
} as unknown as AuthenticatedSession;

const request = (method: string, path: string) =>
  new Request(`https://www.dokiments.com${path}`, { method });

beforeEach(() => {
  firestore.createFirestoreDocument.mockResolvedValue({});
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("recordAdminAction", () => {
  it("writes who did what, without the email or any body", async () => {
    const recorded = await recordAdminAction(
      request("GET", "/api/admin/users/abc123"),
      session,
    );
    const [path, fields, token] =
      firestore.createFirestoreDocument.mock.calls[0];

    expect(recorded).toBe(true);
    expect(path).toMatch(/^auditLog\/[0-9a-f-]{36}$/);
    expect(token).toBe("token");
    expect(fields).toMatchObject({
      action: { stringValue: "Viewed account" },
      adminName: { stringValue: "Anthony" },
      adminUid: { stringValue: "u_admin" },
      area: { stringValue: "Users" },
      method: { stringValue: "GET" },
      target: { stringValue: "abc123" },
    });
    expect(JSON.stringify(fields)).not.toContain("@");
  });

  it("skips paths that are not recorded", async () => {
    expect(
      await recordAdminAction(request("GET", "/api/admin/audit"), session),
    ).toBe(false);
    expect(firestore.createFirestoreDocument).not.toHaveBeenCalled();
  });

  it("never throws when the write fails, and logs no personal details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    firestore.createFirestoreDocument.mockRejectedValue(
      new Error("PERMISSION_DENIED for anthony@dokiments.test"),
    );

    await expect(
      recordAdminAction(request("GET", "/api/admin/users"), session),
    ).resolves.toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toContain("anthony@");

    log.mockRestore();
  });
});

describe("recordScheduledInvoiceRuns", () => {
  const ran = (runId: string, sent: number): DueRunResult => ({
    failed: 0,
    issueDay: "2026-12-01",
    needsReview: 0,
    remaining: 0,
    runId,
    sent,
    skipped: 0,
    status: "sent",
    total: sent,
    undeliverable: 0,
  });

  it("writes one entry per run under the scheduler actor, with counts only", async () => {
    const written = await recordScheduledInvoiceRuns(
      [ran("run_a", 12), { runId: "run_b", status: "error" }],
      "billing-token",
    );

    expect(written).toBe(2);
    expect(firestore.createFirestoreDocument).toHaveBeenCalledTimes(2);

    const [path, fields, token] =
      firestore.createFirestoreDocument.mock.calls[0];
    expect(path).toMatch(/^auditLog\/[0-9a-f-]{36}$/);
    expect(token).toBe("billing-token");
    expect(fields).toMatchObject({
      action: { stringValue: "Scheduled invoice run: 12 sent" },
      adminName: { stringValue: "Scheduled invoice send" },
      adminUid: { stringValue: "system:invoice-scheduler" },
      area: { stringValue: "Invoices" },
      isDestructive: { booleanValue: false },
      method: { stringValue: "SCHEDULED" },
      target: { stringValue: "run_a" },
    });
    expect(JSON.stringify(fields)).not.toContain("@");
    expect(firestore.createFirestoreDocument.mock.calls[1][1]).toMatchObject({
      action: { stringValue: "Scheduled invoice run: stopped with an error" },
    });
  });

  it("writes nothing when no run was due", async () => {
    expect(await recordScheduledInvoiceRuns([], "billing-token")).toBe(0);
    expect(firestore.createFirestoreDocument).not.toHaveBeenCalled();
  });

  it("keeps going and never throws when a write fails, logging no details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    firestore.createFirestoreDocument
      .mockRejectedValueOnce(
        new Error("PERMISSION_DENIED for billing@dokiments.test"),
      )
      .mockResolvedValueOnce({});

    await expect(
      recordScheduledInvoiceRuns(
        [ran("run_a", 1), ran("run_b", 2)],
        "billing-token",
      ),
    ).resolves.toBe(1);
    expect(firestore.createFirestoreDocument).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain("billing@");

    log.mockRestore();
  });
});

describe("listAuditEntries", () => {
  const document = (id: string, at: string, area = "Users") => ({
    fields: {
      action: { stringValue: "Viewed accounts" },
      adminName: { stringValue: "Anthony" },
      adminUid: { stringValue: "u_admin" },
      area: { stringValue: area },
      at: { timestampValue: at },
      isDestructive: { booleanValue: false },
      method: { stringValue: "GET" },
      target: { stringValue: "All" },
    },
    name: `projects/p/databases/(default)/documents/auditLog/${id}`,
  });

  it("asks for the newest page first, newest entry first", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([
      document("b", "2026-12-02T10:00:00.000Z"),
    ]);

    const page = await listAuditEntries("token");

    expect(firestore.runFirestoreQuery).toHaveBeenCalledWith(
      "auditLog",
      [],
      "token",
      AUDIT_PAGE_SIZE,
      { direction: "DESCENDING", field: "at" },
    );
    expect(page.entries[0]).toMatchObject({
      id: "b",
      at: Date.parse("2026-12-02T10:00:00.000Z"),
    });
    expect(page.nextCursor).toBeNull();
  });

  it("filters to older entries when given a cursor", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([]);

    await listAuditEntries("token", 1_000);

    expect(firestore.runFirestoreQuery.mock.calls[0][1]).toMatchObject([
      { field: "at", op: "LESS_THAN" },
    ]);
  });

  it("returns a cursor only when the page is full, and skips malformed entries", async () => {
    const full = Array.from({ length: AUDIT_PAGE_SIZE }, (_, index) =>
      document(
        `e${index}`,
        `2026-12-01T10:00:${String(59 - index).padStart(2, "0")}.000Z`,
      ),
    );
    full[3] = document("odd", "2026-12-01T10:00:00.000Z", "Nonsense");
    firestore.runFirestoreQuery.mockResolvedValue(full);

    const page = await listAuditEntries("token");

    expect(page.entries).toHaveLength(AUDIT_PAGE_SIZE - 1);
    expect(page.nextCursor).toBe(page.entries[page.entries.length - 1].at);
  });
});
