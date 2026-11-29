import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminToken: vi.fn(),
  canSend: true,
  findUid: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/lib/push/send-push", () => ({
  canSendPushToUid: () => mocks.canSend,
  sendPushToUid: mocks.send,
}));
vi.mock("@/lib/firebase/server-admin", () => ({
  getAdminAccessToken: mocks.adminToken,
}));
vi.mock("@/lib/firebase/server-admin-accounts", () => ({
  findVerifiedUidByEmail: mocks.findUid,
}));

import type { AuthSession } from "@/types/auth";

import { pushDocumentShared } from "./push-document-shared";

const session = {
  user: { displayName: "Alice", email: "alice@example.com", uid: "alice-uid" },
} as unknown as AuthSession;

const input = {
  created: true,
  documentName: "NDA",
  recipientEmail: "bob@example.com",
  sharedDocumentId: "alice-uid_doc1",
};

beforeEach(() => {
  mocks.canSend = true;
  mocks.adminToken.mockReset().mockResolvedValue("admin");
  mocks.findUid.mockReset().mockResolvedValue("bob-uid");
  mocks.send.mockReset().mockResolvedValue({ ok: true, removed: 0, sent: 1 });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("pushDocumentShared", () => {
  it("pushes the bell's wording to the verified recipient", async () => {
    const result = await pushDocumentShared(session, {
      ...input,
      documentTitle: "Mutual NDA",
    });

    expect(result).toEqual({ pushed: true, sent: 1 });
    expect(mocks.findUid).toHaveBeenCalledWith("bob@example.com", "admin");
    expect(mocks.send).toHaveBeenCalledWith("bob-uid", {
      body: "Mutual NDA",
      tag: "document-shared:alice-uid_doc1",
      title: "Alice shared a document",
      url: "/my-documents?tab=shared",
    });
  });

  it("does not announce a refreshed share again", async () => {
    expect(
      await pushDocumentShared(session, { ...input, created: false }),
    ).toEqual({ pushed: false, reason: "not-new" });
    expect(mocks.findUid).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("sends nothing when the recipient has no verified account", async () => {
    mocks.findUid.mockResolvedValue(null);

    expect(await pushDocumentShared(session, input)).toEqual({
      pushed: false,
      reason: "no-account",
    });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("does no lookup when push is not available", async () => {
    mocks.canSend = false;

    expect(await pushDocumentShared(session, input)).toEqual({
      pushed: false,
      reason: "disabled",
    });
    expect(mocks.adminToken).not.toHaveBeenCalled();
  });

  it("never throws", async () => {
    mocks.adminToken.mockRejectedValue(new Error("bad key"));

    expect(await pushDocumentShared(session, input)).toEqual({
      pushed: false,
      reason: "error",
    });
  });
});
