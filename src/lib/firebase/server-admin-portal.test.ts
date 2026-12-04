import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getSystemStatus,
  getUserDetail,
  listAdministrators,
} from "@/lib/firebase/server-admin-portal";
import type { AuthSession } from "@/types/auth";

const firestore = vi.hoisted(() => ({
  getFirestoreDocument: vi.fn(),
  listFirestoreCollection: vi.fn(),
  runFirestoreQuery: vi.fn(),
}));
const feedback = vi.hoisted(() => ({ listFeedbackForUser: vi.fn() }));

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
