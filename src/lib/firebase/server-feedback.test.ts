import { afterEach, describe, expect, it, vi } from "vitest";

import { listFeedbackForUser } from "@/lib/firebase/server-feedback";
import type { AuthSession } from "@/types/auth";

const firestore = vi.hoisted(() => ({ runFirestoreQuery: vi.fn() }));

vi.mock("@/lib/firebase/server-firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/firebase/server-firestore")>()),
  ...firestore,
}));

const entry = (id: string, createdAt: string) => ({
  fields: {
    createdAt: { timestampValue: createdAt },
    message: { stringValue: "Hello" },
    type: { stringValue: "problem" },
    uid: { stringValue: "u1" },
  },
  name: `projects/p/databases/(default)/documents/feedback/${id}`,
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("listFeedbackForUser", () => {
  it("asks Firestore for that account's records and sorts newest first", async () => {
    firestore.runFirestoreQuery.mockResolvedValue([
      entry("a", "2026-01-01T00:00:00Z"),
      entry("b", "2026-03-01T00:00:00Z"),
    ]);

    const result = await listFeedbackForUser(
      { idToken: "token", user: { uid: "admin" } } as AuthSession,
      "u1",
    );

    expect(firestore.runFirestoreQuery).toHaveBeenCalledWith(
      "feedback",
      { field: "uid", op: "EQUAL", value: { stringValue: "u1" } },
      "token",
    );
    expect(result.map((item) => item.id)).toEqual(["b", "a"]);
  });
});
