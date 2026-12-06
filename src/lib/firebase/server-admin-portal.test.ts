import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ACCOUNT_PAGE_SIZE,
  getAccountCounts,
  getNewsletterSummary,
  listAccountPage,
  listBillingAccounts,
  MAX_BILLING_ACCOUNTS,
  getSystemStatus,
  getUserDetail,
  listAdministrators,
} from "@/lib/firebase/server-admin-portal";
import type { AuthSession } from "@/types/auth";

const firestore = vi.hoisted(() => ({
  countFirestoreDocuments: vi.fn(),
  getFirestoreDocument: vi.fn(),
  listFirestoreCollection: vi.fn(),
  runFirestoreQuery: vi.fn(),
}));
const feedback = vi.hoisted(() => ({ listFeedbackForUser: vi.fn() }));
const adminAccess = vi.hoisted(() => ({ getAdminAccessToken: vi.fn() }));
const accountLookup = vi.hoisted(() => ({ findEmailsWithAccount: vi.fn() }));

vi.mock("@/lib/firebase/server-admin", () => adminAccess);
vi.mock("@/lib/firebase/server-admin-accounts", () => accountLookup);

vi.mock("@/lib/firebase/server-firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/firebase/server-firestore")>()),
  ...firestore,
}));
vi.mock("@/lib/firebase/server-feedback", () => feedback);

const account = (id: string, createdAt: string, role = "superadmin") => ({
  fields: {
    createdAt: { timestampValue: createdAt },
    displayName: { stringValue: id },
    email: { stringValue: `${id}@x.test` },
    provider: { stringValue: "password" },
    role: { stringValue: role },
  },
  name: `projects/p/databases/(default)/documents/users/${id}`,
});

const session = { idToken: "token", user: { uid: "admin" } } as AuthSession;

afterEach(() => {
  vi.clearAllMocks();
});

describe("listAdministrators", () => {
  it("queries only superadmins, newest first", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([
      account("old", "2026-01-01T00:00:00Z"),
      account("new", "2026-06-01T00:00:00Z"),
    ]);

    const admins = await listAdministrators("token");

    expect(firestore.runFirestoreQuery).toHaveBeenCalledWith(
      "users",
      { field: "role", op: "EQUAL", value: { stringValue: "superadmin" } },
      "token",
    );
    expect(admins.map((entry) => entry.uid)).toEqual(["new", "old"]);
  });
});

describe("getSystemStatus", () => {
  it("lists administrators without reading every account", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([
      account("boss", "2026-01-01T00:00:00Z"),
    ]);

    const status = await getSystemStatus("token");

    expect(status.administrators.map((entry) => entry.uid)).toEqual(["boss"]);
    expect(firestore.listFirestoreCollection).not.toHaveBeenCalled();
  });
});

describe("getUserDetail", () => {
  it("reads one profile and only that account's feedback", async () => {
    firestore.getFirestoreDocument.mockResolvedValue(
      account("u1", "2026-02-01T00:00:00Z", "gold"),
    );
    feedback.listFeedbackForUser.mockResolvedValue([{ id: "f1", uid: "u1" }]);

    const detail = await getUserDetail("u1", session);

    expect(firestore.getFirestoreDocument).toHaveBeenCalledWith(
      "users/u1",
      "token",
    );
    expect(feedback.listFeedbackForUser).toHaveBeenCalledWith(session, "u1");
    expect(detail?.account.role).toBe("gold");
    expect(detail?.feedback).toEqual([{ id: "f1", uid: "u1" }]);
  });

  it("returns null when no profile has that UID", async () => {
    firestore.getFirestoreDocument.mockResolvedValue(null);
    feedback.listFeedbackForUser.mockResolvedValue([]);

    await expect(getUserDetail("ghost", session)).resolves.toBeNull();
  });
});

type CountFilter = {
  field: string;
  value: { stringValue?: string; timestampValue?: string };
};

describe("getAccountCounts", () => {
  const now = Date.UTC(2026, 11, 5);
  const WEEK = 7 * 86_400_000;

  // Answers each count by the filter it was asked for.
  const stubCounts = (
    perRole: Record<string, number>,
    total: number,
    perWeek: number[],
  ) =>
    firestore.countFirestoreDocuments.mockImplementation(
      async (_collection: string, filter: CountFilter | CountFilter[]) => {
        const filters = Array.isArray(filter) ? filter : [filter];
        if (filters.length === 0) return total;
        if (filters[0].field === "role")
          return perRole[filters[0].value.stringValue ?? ""] ?? 0;
        const start = Date.parse(filters[0].value.timestampValue ?? "");
        return perWeek[Math.round((start - (now - 12 * WEEK)) / WEEK)];
      },
    );

  it("counts every plan, derives Free from the total and never loads accounts", async () => {
    stubCounts(
      { gold: 2, silver: 2, special: 1, superadmin: 1 },
      10,
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 3],
    );

    const counts = await getAccountCounts("token", now);

    expect(counts.total).toBe(10);
    expect(counts.byRole).toEqual({
      free: 4,
      gold: 2,
      silver: 2,
      special: 1,
      superadmin: 1,
    });
    expect(counts.paid).toBe(4);
    expect(counts.newThisWeek).toBe(3);
    expect(counts.asOf).toBe(now);
    expect(counts.signups).toHaveLength(12);
    expect(counts.signups[0].weekStart).toBe(now - 12 * WEEK);
    expect(counts.signups.at(-1)).toEqual({ count: 3, weekStart: now - WEEK });
    expect(firestore.listFirestoreCollection).not.toHaveBeenCalled();
    expect(firestore.runFirestoreQuery).not.toHaveBeenCalled();
  });

  it("counts a profile with an unknown role as Free and never goes negative", async () => {
    stubCounts({ gold: 1 }, 3, new Array(12).fill(0));
    expect((await getAccountCounts("token", now)).byRole.free).toBe(2);

    stubCounts({ gold: 5 }, 3, new Array(12).fill(0));
    expect((await getAccountCounts("token", now)).byRole.free).toBe(0);
  });

  it("passes a refusal through", async () => {
    firestore.countFirestoreDocuments.mockRejectedValue(
      new Error("PERMISSION_DENIED"),
    );

    await expect(getAccountCounts("token", now)).rejects.toThrow(
      "PERMISSION_DENIED",
    );
  });
});

describe("listBillingAccounts", () => {
  it("queries only Silver and Gold, newest first", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([
      account("old", "2026-01-01T00:00:00Z", "silver"),
      account("new", "2026-06-01T00:00:00Z", "gold"),
    ]);

    const accounts = await listBillingAccounts("token");

    expect(firestore.runFirestoreQuery).toHaveBeenCalledWith(
      "users",
      {
        field: "role",
        op: "IN",
        value: {
          arrayValue: {
            values: [{ stringValue: "silver" }, { stringValue: "gold" }],
          },
        },
      },
      "token",
      MAX_BILLING_ACCOUNTS + 1,
    );
    expect(accounts.map((entry) => entry.uid)).toEqual(["new", "old"]);
    expect(firestore.listFirestoreCollection).not.toHaveBeenCalled();
    expect(firestore.getFirestoreDocument).not.toHaveBeenCalled();
  });

  it("adds invoiced accounts the plan query missed, once each, and skips unknown UIDs", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([
      account("paying", "2026-03-01T00:00:00Z", "gold"),
    ]);
    firestore.getFirestoreDocument.mockImplementation(async (path: string) =>
      path === "users/exsub"
        ? account("exsub", "2026-02-01T00:00:00Z", "free")
        : null,
    );

    const accounts = await listBillingAccounts("token", [
      "paying",
      "exsub",
      "exsub",
      "deleted",
    ]);

    expect(accounts.map((entry) => entry.uid)).toEqual(["paying", "exsub"]);
    expect(firestore.getFirestoreDocument).toHaveBeenCalledTimes(2);
    expect(firestore.getFirestoreDocument).not.toHaveBeenCalledWith(
      "users/paying",
      "token",
    );
  });

  it("refuses rather than returning a partial list past the cap", async () => {
    firestore.runFirestoreQuery.mockResolvedValue(
      Array.from({ length: MAX_BILLING_ACCOUNTS + 1 }, (_, i) =>
        account(`u${i}`, "2026-01-01T00:00:00Z", "silver"),
      ),
    );

    await expect(listBillingAccounts("token")).rejects.toThrow("Too many");
  });
});

describe("listAccountPage", () => {
  const rows = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      account(
        `u${index}`,
        `2026-06-${String(28 - index).padStart(2, "0")}T00:00:00.123456Z`,
        "free",
      ),
    );

  it("asks for newest first, one extra row, and counts the total on the first page", async () => {
    firestore.runFirestoreQuery.mockResolvedValue(rows(3));
    firestore.countFirestoreDocuments.mockResolvedValue(3);

    const page = await listAccountPage("token");

    expect(firestore.runFirestoreQuery).toHaveBeenCalledWith(
      "users",
      [],
      "token",
      ACCOUNT_PAGE_SIZE + 1,
      [
        { direction: "DESCENDING", field: "createdAt" },
        { direction: "DESCENDING", field: "__name__" },
      ],
      undefined,
    );
    expect(page.accounts).toHaveLength(3);
    expect(page.nextCursor).toBeNull();
    expect(page.total).toBe(3);
  });

  it("hands back a cursor at the exact timestamp when more remain, without the extra row", async () => {
    firestore.runFirestoreQuery.mockResolvedValue(rows(ACCOUNT_PAGE_SIZE + 1));
    firestore.countFirestoreDocuments.mockResolvedValue(120);

    const page = await listAccountPage("token");

    expect(page.accounts).toHaveLength(ACCOUNT_PAGE_SIZE);
    expect(page.nextCursor).toEqual({
      createdAt: `2026-06-${String(28 - (ACCOUNT_PAGE_SIZE - 1)).padStart(2, "0")}T00:00:00.123456Z`,
      uid: `u${ACCOUNT_PAGE_SIZE - 1}`,
    });
  });

  it("resumes after a cursor and skips the count", async () => {
    firestore.runFirestoreQuery.mockResolvedValue(rows(2));

    const page = await listAccountPage("token", {
      createdAt: "2026-06-10T00:00:00.123456Z",
      uid: "u9",
    });
    const startAfter = firestore.runFirestoreQuery.mock.calls[0][5];

    expect(startAfter[0]).toEqual({
      timestampValue: "2026-06-10T00:00:00.123456Z",
    });
    expect(startAfter[1].referenceValue).toMatch(/\/documents\/users\/u9$/);
    expect(firestore.countFirestoreDocuments).not.toHaveBeenCalled();
    expect(page.total).toBeNull();
  });

  it("passes a refusal through", async () => {
    firestore.runFirestoreQuery.mockRejectedValue(
      new Error("PERMISSION_DENIED"),
    );
    firestore.countFirestoreDocuments.mockResolvedValue(0);

    await expect(listAccountPage("token")).rejects.toThrow("PERMISSION_DENIED");
  });
});

describe("getNewsletterSummary", () => {
  const subscriber = (id: string, email: string) => ({
    fields: {
      createdAt: { timestampValue: "2026-06-01T00:00:00Z" },
      email: { stringValue: email },
      status: { stringValue: "subscribed" },
    },
    name: `projects/p/databases/(default)/documents/newsletter/${id}`,
  });

  beforeEach(() => {
    firestore.listFirestoreCollection.mockResolvedValue([
      subscriber("n1", "maya@laurent.test"),
      subscriber("n2", "web@only.test"),
    ]);
    adminAccess.getAdminAccessToken.mockResolvedValue("admin-token");
  });

  it("names the subscribers that have an account, by ID, ignoring address case", async () => {
    accountLookup.findEmailsWithAccount.mockResolvedValue(
      new Set(["maya@laurent.test"]),
    );

    const summary = await getNewsletterSummary("token");

    expect(accountLookup.findEmailsWithAccount).toHaveBeenCalledWith(
      ["maya@laurent.test", "web@only.test"],
      "admin-token",
    );
    expect(summary.withAccount).toEqual(["n1"]);
    expect(summary.subscribers).toHaveLength(2);
    expect(JSON.stringify(summary.withAccount)).not.toContain("@");
  });

  it("still returns the subscribers, with withAccount null, when the lookup cannot be trusted", async () => {
    accountLookup.findEmailsWithAccount.mockResolvedValue(null);

    const summary = await getNewsletterSummary("token");

    expect(summary.withAccount).toBeNull();
    expect(summary.subscribers).toHaveLength(2);
  });

  it("returns null when there is no admin service account", async () => {
    adminAccess.getAdminAccessToken.mockRejectedValue(
      new Error("No service account is configured."),
    );

    const summary = await getNewsletterSummary("token");

    expect(summary.withAccount).toBeNull();
    expect(accountLookup.findEmailsWithAccount).not.toHaveBeenCalled();
    expect(summary.subscribers).toHaveLength(2);
  });
});
