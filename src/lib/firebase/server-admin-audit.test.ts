import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthenticatedSession } from "@/lib/api/with-session";
import {
  AUDIT_PAGE_SIZE,
  listAuditEntries,
  recordAdminAction,
} from "@/lib/firebase/server-admin-audit";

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
