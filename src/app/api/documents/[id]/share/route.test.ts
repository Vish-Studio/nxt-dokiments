import { sealData } from "iron-session";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const flag = vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
  process.env.SESSION_SECRET = "a-test-secret-that-is-at-least-32-characters";
  return { enabled: true };
});

const email = vi.hoisted(() => ({
  notify: vi.fn(async () => ({ sent: true })),
  push: vi.fn(async () => ({ pushed: true, sent: 1 })),
  scheduled: [] as (() => unknown)[],
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (callback: () => unknown) => email.scheduled.push(callback),
}));

vi.mock("@/lib/sharing/notify-document-shared", () => ({
  notifyDocumentShared: email.notify,
}));

vi.mock("@/lib/sharing/push-document-shared", () => ({
  pushDocumentShared: email.push,
}));

vi.mock("@/lib/sharing/feature-flag", () => ({
  get documentSharingEnabled() {
    return flag.enabled;
  },
}));

import { sessionOptions } from "@/lib/session";

import { POST } from "./route";

const OWNER_EMAIL = "owner@example.com";

type FirestoreStub = {
  ledger: string[];
  logo: boolean;
  sharedDocument: "absent" | "denied" | Record<string, unknown>;
  senderField: boolean;
  signable: boolean;
  sourceDocument: boolean;
};

let stub: FirestoreStub;
let commits: {
  writes: {
    currentDocument?: { exists: boolean };
    update?: {
      fields?: {
        branding?: object;
        values?: { mapValue?: { fields?: object } };
      };
    };
  }[];
}[];
let commitStatus: number;

const string = (value: string) => ({ stringValue: value });
const timestamp = (value: string) => ({ timestampValue: value });

const field = (key: string, label: string) => ({
  mapValue: {
    fields: { key: string(key), label: string(label), type: string("text") },
  },
});

const LOGO_FILE = "AbCdEfGhIjKlMnOpQrSt_-.png";
const brandingValue = {
  mapValue: {
    fields: {
      logo: {
        mapValue: {
          fields: {
            contentType: string("image/png"),
            height: { integerValue: "300" },
            path: string(`branding/owneruid/${LOGO_FILE}`),
            url: string(`/logos/owneruid/${LOGO_FILE}`),
            width: { integerValue: "770" },
          },
        },
      },
    },
  },
};

const buildUserDocument = (signable: boolean, senderField: boolean) => ({
  fields: {
    ...(stub.logo ? { branding: brandingValue } : {}),
    createdAt: timestamp("2026-10-01T00:00:00.000Z"),
    name: string("NDA"),
    templateId: string("nda"),
    templateSnapshot: {
      mapValue: {
        fields: {
          description: string(""),
          documentType: string("nda"),
          fields: {
            arrayValue: {
              values: [
                field(
                  signable ? "recipientSignature" : "notes",
                  "Recipient signature",
                ),
                ...(senderField
                  ? [field("senderSignature", "Sender signature")]
                  : []),
              ],
            },
          },
          name: string("NDA"),
          style: { mapValue: { fields: { id: string("classic") } } },
        },
      },
    },
    updatedAt: timestamp("2026-10-01T00:00:00.000Z"),
    values: {
      mapValue: {
        fields: {
          party: string("Acme"),
          recipientSignature: string("Typed by the owner"),
        },
      },
    },
  },
  name: "projects/p/databases/(default)/documents/users/owner-uid/documents/doc_1",
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const installFetch = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.endsWith(":commit")) {
        commits.push(JSON.parse(String(init?.body)));
        return commitStatus === 200
          ? json({})
          : json({ error: { status: "FAILED_PRECONDITION" } }, commitStatus);
      }
      if (url.includes("/users/owner-uid/documents/doc_1")) {
        return stub.sourceDocument
          ? json(buildUserDocument(stub.signable, stub.senderField))
          : json({}, 404);
      }
      if (url.includes("/users/owner-uid/shareRecipients")) {
        return json({
          documents: stub.ledger.map((email) => ({
            fields: {
              email: string(email),
              firstSharedAt: timestamp("2026-09-01T00:00:00.000Z"),
              lastSharedAt: timestamp("2026-09-01T00:00:00.000Z"),
            },
            name: `projects/p/databases/(default)/documents/users/owner-uid/shareRecipients/${email}`,
          })),
        });
      }
      if (url.includes("/sharedDocuments/")) {
        if (stub.sharedDocument === "absent") return json({}, 404);
        if (stub.sharedDocument === "denied") {
          return json({ error: { status: "PERMISSION_DENIED" } }, 403);
        }
        return json(stub.sharedDocument);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    }),
  );

const sharedDocument = (overrides: {
  locked?: boolean;
  ownerSignedAt?: string;
  recipientEmail?: string;
  status?: string;
  viewed?: boolean;
}) => ({
  fields: {
    createdAt: timestamp("2026-10-02T00:00:00.000Z"),
    locked: { booleanValue: overrides.locked ?? false },
    name: string("NDA"),
    ownerEmail: string(OWNER_EMAIL),
    ownerId: string("owner-uid"),
    ownerName: string("Owner"),
    recipients: {
      arrayValue: {
        values: [
          {
            mapValue: {
              fields: {
                email: string(overrides.recipientEmail ?? "bob@example.com"),
                invitedAt: timestamp("2026-10-02T00:00:00.000Z"),
                status: string(overrides.status ?? "pending"),
              },
            },
          },
        ],
      },
    },
    signatures: {
      mapValue: {
        fields: overrides.ownerSignedAt
          ? {
              "owner-uid": {
                mapValue: {
                  fields: {
                    email: string(OWNER_EMAIL),
                    signedAt: timestamp(overrides.ownerSignedAt),
                    type: string("typed"),
                    value: string("Olivia Owner"),
                  },
                },
              },
            }
          : {},
      },
    },
    sourceDocumentId: string("doc_1"),
    templateId: string("nda"),
    updatedAt: timestamp("2026-10-02T00:00:00.000Z"),
    values: { mapValue: { fields: {} } },
    ...(overrides.viewed
      ? {
          views: {
            mapValue: {
              fields: {
                "bob-uid": {
                  mapValue: {
                    fields: {
                      email: string(
                        overrides.recipientEmail ?? "bob@example.com",
                      ),
                      viewedAt: timestamp("2026-10-03T00:00:00.000Z"),
                    },
                  },
                },
              },
            },
          },
        }
      : {}),
  },
  name: "projects/p/databases/(default)/documents/sharedDocuments/owner-uid_doc_1",
});

const sessionCookie = async () => {
  const sealed = await sealData(
    {
      absoluteExpiresAt: Date.now() + 3_600_000,
      expiresAt: Date.now() + 3_600_000,
      idToken: "h.e30.s",
      refreshToken: "refresh",
      user: {
        displayName: "Owner",
        email: OWNER_EMAIL,
        provider: "password",
        role: "free",
        uid: "owner-uid",
      },
    },
    { password: sessionOptions.password, ttl: 3600 },
  );
  return `${sessionOptions.cookieName}=${sealed}`;
};

const shareRequest = async (body: unknown, signedIn = true) =>
  new Request("http://localhost/api/documents/doc_1/share", {
    body: JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      ...(signedIn ? { cookie: await sessionCookie() } : {}),
    },
    method: "POST",
  });

const context = { params: Promise.resolve({ id: "doc_1" }) };

const post = async (body: unknown, { signedIn = true } = {}) =>
  POST(await shareRequest(body, signedIn), context);

beforeEach(() => {
  email.notify.mockClear();
  email.push.mockClear();
  email.scheduled.length = 0;
  flag.enabled = true;
  commits = [];
  commitStatus = 200;
  stub = {
    ledger: [],
    logo: false,
    sharedDocument: "denied",
    senderField: false,
    signable: true,
    sourceDocument: true,
  };
  installFetch();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/documents/:id/share", () => {
  it("creates the share and ledger entry in one commit for a new recipient", async () => {
    const response = await post({ email: "  Bob@Example.com " });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.sharedDocumentId).toBe("owner-uid_doc_1");
    expect(body.recipient).toEqual({
      email: "bob@example.com",
      status: "pending",
    });
    expect(commits).toHaveLength(1);
    expect(commits[0].writes.map((write) => write.currentDocument)).toEqual([
      { exists: false },
      { exists: false },
    ]);
  });

  it("never copies the owner's typed recipient signature into the shared copy", async () => {
    await post({ email: "bob@example.com" });

    const copied =
      commits[0].writes[0].update?.fields?.values?.mapValue?.fields;
    expect(copied).toHaveProperty("party");
    expect(copied).not.toHaveProperty("recipientSignature");
  });

  describe("sender signature", () => {
    type StoredSignatures = {
      mapValue: {
        fields: Record<
          string,
          {
            mapValue: {
              fields: {
                email: { stringValue: string };
                signedAt: { timestampValue: string };
                type: { stringValue: string };
                value: { stringValue: string };
              };
            };
          }
        >;
      };
    };

    const writtenSignatures = () =>
      (
        commits[0].writes[0].update?.fields as unknown as {
          signatures: StoredSignatures;
        }
      ).signatures.mapValue.fields;

    beforeEach(() => {
      stub.senderField = true;
    });

    it("stores the typed signature under the owner's uid in the same commit as the copy", async () => {
      const response = await post({
        email: "bob@example.com",
        senderSignature: "  Olivia Owner ",
      });

      expect(response.status).toBe(201);
      expect(commits).toHaveLength(1);
      const entry = writtenSignatures()["owner-uid"].mapValue.fields;
      expect(entry.value.stringValue).toBe("Olivia Owner");
      expect(entry.email.stringValue).toBe(OWNER_EMAIL);
      expect(entry.type.stringValue).toBe("typed");
      expect(entry.signedAt.timestampValue).toBeTruthy();
      expect(Object.keys(writtenSignatures())).toEqual(["owner-uid"]);
    });

    it("refuses a missing or blank signature when the layout asks for one", async () => {
      for (const body of [
        { email: "bob@example.com" },
        { email: "bob@example.com", senderSignature: "   " },
      ]) {
        const response = await post(body);

        expect(response.status).toBe(400);
        expect((await response.json()).error).toMatch(/sign/i);
      }
      expect(commits).toHaveLength(0);
    });

    it("refuses a signature over 200 characters", async () => {
      const response = await post({
        email: "bob@example.com",
        senderSignature: "x".repeat(201),
      });

      expect(response.status).toBe(400);
      expect(commits).toHaveLength(0);
    });

    it("rewrites the signature with a new signedAt on a re-share", async () => {
      stub.sharedDocument = sharedDocument({});
      stub.ledger = ["bob@example.com"];

      const response = await post({
        email: "bob@example.com",
        senderSignature: "Olivia O.",
      });

      expect(response.status).toBe(200);
      const entry = writtenSignatures()["owner-uid"].mapValue.fields;
      expect(entry.value.stringValue).toBe("Olivia O.");
      expect(
        Date.parse(entry.signedAt.timestampValue) > Date.parse("2026-10-02"),
      ).toBe(true);
    });

    it("keeps the stored signature and its signedAt on a resend", async () => {
      stub.sharedDocument = sharedDocument({
        ownerSignedAt: "2026-10-02T00:00:00.000Z",
      });
      stub.ledger = ["bob@example.com"];

      const response = await post({ email: "bob@example.com" });

      expect(response.status).toBe(200);
      const entry = writtenSignatures()["owner-uid"].mapValue.fields;
      expect(entry.value.stringValue).toBe("Olivia Owner");
      expect(entry.signedAt.timestampValue).toBe("2026-10-02T00:00:00.000Z");
    });

    it("still refuses a resend when the copy carries no signature", async () => {
      stub.sharedDocument = sharedDocument({});
      stub.ledger = ["bob@example.com"];

      expect((await post({ email: "bob@example.com" })).status).toBe(400);
      expect(commits).toHaveLength(0);
    });

    it("does not ask a view-only share for a signature", async () => {
      stub.signable = false;

      const response = await post({
        email: "bob@example.com",
        senderSignature: "Olivia Owner",
      });

      expect(response.status).toBe(201);
      expect(writtenSignatures()).toEqual({});
    });

    it("changes nothing once the recipient has signed", async () => {
      stub.sharedDocument = sharedDocument({ locked: true });

      const response = await post({
        email: "bob@example.com",
        senderSignature: "Olivia Owner",
      });

      expect(response.status).toBe(409);
      expect(commits).toHaveLength(0);
    });

    it("ignores a signature for a layout without a sender signature field", async () => {
      stub.senderField = false;

      const response = await post({
        email: "bob@example.com",
        senderSignature: "Olivia Owner",
      });

      expect(response.status).toBe(201);
      expect(writtenSignatures()).toEqual({});
    });

    it("shares a layout without the field exactly as before when none is sent", async () => {
      stub.senderField = false;

      expect((await post({ email: "bob@example.com" })).status).toBe(201);
      expect(writtenSignatures()).toEqual({});
    });
  });

  it("carries the document's logo into the shared copy", async () => {
    stub.logo = true;

    await post({ email: "bob@example.com" });

    expect(commits[0].writes[0].update?.fields?.branding).toEqual(
      brandingValue,
    );
  });

  it("writes no logo into the copy of a document without one", async () => {
    await post({ email: "bob@example.com" });

    expect(commits[0].writes[0].update?.fields).not.toHaveProperty("branding");
  });

  it("treats an absent shared document the same as a refused read", async () => {
    stub.sharedDocument = "absent";

    expect((await post({ email: "bob@example.com" })).status).toBe(201);
  });

  it("is idempotent: sharing again with the same address updates in place", async () => {
    stub.sharedDocument = sharedDocument({});
    stub.ledger = ["bob@example.com"];

    const response = await post({ email: "BOB@example.com" });

    expect(response.status).toBe(200);
    expect(commits[0].writes.map((write) => write.currentDocument)).toEqual([
      { exists: true },
      { exists: true },
    ]);
  });

  it("rejects sharing with yourself", async () => {
    const response = await post({ email: "Owner@Example.com" });

    expect(response.status).toBe(400);
    expect(commits).toHaveLength(0);
  });

  it("returns 404 when the document does not exist or is not owned", async () => {
    stub.sourceDocument = false;

    expect((await post({ email: "bob@example.com" })).status).toBe(404);
    expect(commits).toHaveLength(0);
  });

  it("shares a document with no recipient signature view-only", async () => {
    stub.signable = false;

    const response = await post({ email: "bob@example.com" });
    expect(response.status).toBe(201);
    expect(commits).toHaveLength(1);

    await Promise.all(email.scheduled.map((callback) => callback()));
    expect(email.notify).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ signable: false }),
    );
  });

  it("returns 401 without a session", async () => {
    expect(
      (await post({ email: "bob@example.com" }, { signedIn: false })).status,
    ).toBe(401);
  });

  it("returns 404 while the feature flag is off", async () => {
    flag.enabled = false;

    expect((await post({ email: "bob@example.com" })).status).toBe(404);
    expect(commits).toHaveLength(0);
  });

  it("returns 400 for a missing or malformed email", async () => {
    expect((await post({})).status).toBe(400);
    expect((await post({ email: "not-an-email" })).status).toBe(400);
  });

  it("returns 409 when the document is already shared with someone else", async () => {
    stub.sharedDocument = sharedDocument({
      recipientEmail: "carol@example.com",
    });

    const response = await post({ email: "bob@example.com" });

    expect(response.status).toBe(409);
    expect(commits).toHaveLength(0);
  });

  it("allows a new address once the previous recipient was revoked", async () => {
    stub.sharedDocument = sharedDocument({
      recipientEmail: "carol@example.com",
      status: "revoked",
    });

    const response = await post({ email: "bob@example.com" });

    expect(response.status).toBe(201);
    expect(commits).toHaveLength(1);
  });

  it("reactivates a revoked recipient and counts it as a new share", async () => {
    stub.sharedDocument = sharedDocument({ status: "revoked" });
    stub.ledger = ["bob@example.com"];

    const response = await post({ email: "bob@example.com" });

    expect(response.status).toBe(201);
    expect(commits).toHaveLength(1);
  });

  it("clears the earlier view when a revoked recipient is re-shared", async () => {
    stub.sharedDocument = sharedDocument({ status: "revoked", viewed: true });

    await post({ email: "bob@example.com" });

    expect(JSON.stringify(commits[0].writes[0])).not.toContain("viewedAt");
  });

  it("keeps the view on a plain re-share", async () => {
    stub.sharedDocument = sharedDocument({ viewed: true });

    await post({ email: "bob@example.com" });

    expect(JSON.stringify(commits[0].writes[0])).toContain("viewedAt");
  });

  it("returns 409 once the shared document is locked", async () => {
    stub.sharedDocument = sharedDocument({ locked: true });

    const response = await post({ email: "bob@example.com" });

    expect(response.status).toBe(409);
    expect(commits).toHaveLength(0);
  });

  it("returns 409 when a concurrent request wins the commit", async () => {
    commitStatus = 409;

    expect((await post({ email: "bob@example.com" })).status).toBe(409);
  });
});

describe("POST /api/documents/:id/share notification", () => {
  const runScheduled = () =>
    Promise.all(email.scheduled.map((callback) => callback()));

  it("emails the recipient after the response with the 'shared' wording", async () => {
    const response = await post({ email: "Bob@Example.com" });
    expect(response.status).toBe(201);
    expect(email.notify).not.toHaveBeenCalled();

    await runScheduled();

    expect(email.notify).toHaveBeenCalledTimes(1);
    expect(email.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({ uid: "owner-uid" }),
      }),
      expect.objectContaining({
        created: true,
        documentName: "NDA",
        recipientEmail: "bob@example.com",
        sharedDocumentId: "owner-uid_doc_1",
        sharedAt: expect.any(Number),
        signable: true,
      }),
    );
  });

  it("pushes to the recipient after the response, independently of the email", async () => {
    email.notify.mockRejectedValueOnce(new Error("email down"));

    await post({ email: "Bob@Example.com" });
    expect(email.push).not.toHaveBeenCalled();
    await Promise.allSettled(email.scheduled.map((callback) => callback()));

    expect(email.push).toHaveBeenCalledWith(
      expect.objectContaining({
        user: expect.objectContaining({ uid: "owner-uid" }),
      }),
      expect.objectContaining({
        created: true,
        documentName: "NDA",
        recipientEmail: "bob@example.com",
        sharedDocumentId: "owner-uid_doc_1",
      }),
    );
  });

  it("passes created=false on a re-share", async () => {
    stub.sharedDocument = sharedDocument({});
    stub.ledger = ["bob@example.com"];

    await post({ email: "bob@example.com" });
    await runScheduled();

    expect(email.notify).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ created: false }),
    );
  });

  it.each([
    ["the document is not found", () => (stub.sourceDocument = false)],
    [
      "the document is locked",
      () => (stub.sharedDocument = sharedDocument({ locked: true })),
    ],
    ["the feature flag is off", () => (flag.enabled = false)],
  ])("schedules no email when %s", async (_, arrange) => {
    arrange();

    await post({ email: "bob@example.com" });

    expect(email.scheduled).toHaveLength(0);
  });
});

describe("POST /api/documents/:id/share with a plan limit", () => {
  it("returns 403 when a new recipient would exceed the limit", async () => {
    vi.resetModules();
    vi.doMock("@/lib/sharing/policy", async (importOriginal) => {
      const original =
        await importOriginal<typeof import("@/lib/sharing/policy")>();
      return {
        ...original,
        canShareWith: (input: Parameters<typeof original.canShareWith>[0]) =>
          original.canShareWith(input, {
            free: 1,
            gold: 1,
            silver: 1,
            special: 1,
            superadmin: 1,
          }),
      };
    });
    const { POST: limitedPost } = await import("./route");
    stub.ledger = ["alice@example.com"];

    const response = await limitedPost(
      await shareRequest({ email: "bob@example.com" }),
      context,
    );

    expect(response.status).toBe(403);
    expect(commits).toHaveLength(0);
    vi.doUnmock("@/lib/sharing/policy");
  });
});
