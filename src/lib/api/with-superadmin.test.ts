import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: { enabled: true },
  getFirestoreDocument: vi.fn(),
  role: "superadmin",
  sessionRead: vi.fn(),
}));

vi.mock("@/lib/admin/feature-flag", () => ({
  get adminPortalEnabled() {
    return mocks.flag.enabled;
  },
}));

// The audit entry is written in `after()`, which only works inside a request.
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/firebase/server-admin-audit", () => ({
  recordAdminAction: vi.fn(),
}));

// Stands in for the cookie check: every caller is signed in with the role the
// test sets, and `sessionRead` records that the session was looked at.
vi.mock("@/lib/api/with-session", async () => {
  const { handleApiError } = await import("@/lib/api/errors");

  return {
    withSession:
      (
        handler: (
          request: Request,
          context: unknown,
          session: unknown,
        ) => Promise<Response>,
      ) =>
      async (request: Request, context: unknown) => {
        mocks.sessionRead();
        try {
          return await handler(request, context, {
            idToken: "t",
            user: { role: mocks.role, uid: "u_1" },
          });
        } catch (error) {
          return handleApiError(error);
        }
      },
  };
});

vi.mock("@/lib/firebase/server-firestore", () => ({
  getFirestoreDocument: mocks.getFirestoreDocument,
  readString: (value?: { stringValue?: string }) => value?.stringValue ?? "",
}));

const { withSuperadmin } = await import("@/lib/api/with-superadmin");

const handler = vi.fn(async () => Response.json({ ok: true }));
const route = withSuperadmin(handler);
const call = () => route(new Request("http://localhost/api/admin/users"), {});

beforeEach(() => {
  mocks.getFirestoreDocument.mockResolvedValue({
    fields: { role: { stringValue: "superadmin" } },
  });
});

afterEach(() => {
  vi.clearAllMocks();
  mocks.flag.enabled = true;
  mocks.role = "superadmin";
});

describe("withSuperadmin", () => {
  it("runs the handler for a superadmin while the portal is on", async () => {
    expect((await call()).status).toBe(200);
    expect(handler).toHaveBeenCalledOnce();
  });

  it("answers 404 for everyone, before reading the session, while the portal is off", async () => {
    mocks.flag.enabled = false;

    const response = await call();

    expect(response.status).toBe(404);
    expect(mocks.sessionRead).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it("answers 404 to a customer", async () => {
    mocks.role = "gold";

    expect((await call()).status).toBe(404);
    expect(mocks.getFirestoreDocument).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it("answers 404 when Firestore no longer has the superadmin role", async () => {
    mocks.getFirestoreDocument.mockResolvedValue({
      fields: { role: { stringValue: "free" } },
    });

    expect((await call()).status).toBe(404);
    expect(handler).not.toHaveBeenCalled();
  });
});
