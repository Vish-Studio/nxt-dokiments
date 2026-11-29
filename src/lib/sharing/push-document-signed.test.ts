import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@/lib/push/send-push", () => ({ sendPushToUid: mocks.send }));

import type { AuthSession } from "@/types/auth";
import type { SharedDocument } from "@/types/sharing";

import { pushDocumentSigned } from "./push-document-signed";

const session = { user: { uid: "bob-uid" } } as unknown as AuthSession;

const document = (overrides: Partial<SharedDocument> = {}) =>
  ({
    id: "s1",
    name: "NDA",
    ownerId: "owner-uid",
    signatures: {
      "bob-uid": {
        email: "bob@example.com",
        signedAt: 1,
        type: "typed",
        value: "Bob",
      },
    },
    values: {},
    ...overrides,
  }) as unknown as SharedDocument;

beforeEach(() => {
  mocks.send.mockReset().mockResolvedValue({ ok: true, removed: 0, sent: 2 });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe("pushDocumentSigned", () => {
  it("pushes the bell's wording to the owner, never the signer", async () => {
    const result = await pushDocumentSigned(session, document());

    expect(result).toEqual({ pushed: true, sent: 2 });
    expect(mocks.send).toHaveBeenCalledWith("owner-uid", {
      body: "NDA",
      tag: "document-signed:s1:bob-uid",
      title: "bob@example.com signed a document",
      url: "/my-documents/shared/s1",
    });
  });

  it("prefers the document's own title for the body", async () => {
    await pushDocumentSigned(
      session,
      document({ values: { title: "  Mutual NDA " } }),
    );

    expect(mocks.send.mock.calls[0][1].body).toBe("Mutual NDA");
  });

  it("sends nothing when the caller has no signature on the document", async () => {
    expect(
      await pushDocumentSigned(session, document({ signatures: {} })),
    ).toEqual({ pushed: false, reason: "no-signature" });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("reports a disabled push without throwing", async () => {
    mocks.send.mockResolvedValue({ ok: false, reason: "disabled" });

    expect(await pushDocumentSigned(session, document())).toEqual({
      pushed: false,
      reason: "disabled",
    });
  });
});
