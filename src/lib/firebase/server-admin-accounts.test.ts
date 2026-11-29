import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
});

import { findVerifiedUidByEmail } from "./server-admin-accounts";

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubEnv("FIRESTORE_EMULATOR_HOST", "");
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("findVerifiedUidByEmail", () => {
  it("returns the uid of a verified account, looked up by normalised email", async () => {
    const fetchMock = vi.fn(async () =>
      respond({ users: [{ emailVerified: true, localId: "bob-uid" }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await findVerifiedUidByEmail(" Bob@Example.com ", "admin")).toBe(
      "bob-uid",
    );

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://identitytoolkit.googleapis.com/v1/projects/test-project/accounts:lookup",
    );
    expect(JSON.parse(String(init.body))).toEqual({
      email: ["bob@example.com"],
    });
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer admin",
    );
  });

  it("ignores an unverified account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        respond({ users: [{ emailVerified: false, localId: "eve-uid" }] }),
      ),
    );

    expect(await findVerifiedUidByEmail("eve@example.com", "admin")).toBeNull();
  });

  it("returns null when there is no account or the lookup fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respond({})),
    );
    expect(await findVerifiedUidByEmail("a@b.c", "admin")).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respond({}, 403)),
    );
    expect(await findVerifiedUidByEmail("a@b.c", "admin")).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network");
      }),
    );
    expect(await findVerifiedUidByEmail("a@b.c", "admin")).toBeNull();
  });
});
