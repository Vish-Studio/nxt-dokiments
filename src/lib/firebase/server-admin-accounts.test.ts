import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
});

import {
  ACCOUNT_LOOKUP_BATCH_SIZE,
  findEmailsWithAccount,
  findVerifiedUidByEmail,
  MAX_ACCOUNT_LOOKUP_EMAILS,
} from "./server-admin-accounts";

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

describe("findEmailsWithAccount", () => {
  const sentEmails = (fetchMock: ReturnType<typeof vi.fn>, call: number) =>
    JSON.parse(
      (fetchMock.mock.calls[call] as unknown as [string, RequestInit])[1]
        .body as string,
    ).email as string[];

  it("matches without regard to case, counts each address once, and returns only the addresses it was given", async () => {
    const fetchMock = vi.fn(async () =>
      respond({
        users: [
          { email: "Maya@Laurent.test", localId: "u1" },
          { email: "sam@x.test", localId: "u2" },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const found = await findEmailsWithAccount(
      [
        "maya@laurent.test",
        "MAYA@laurent.test",
        " sam@x.test ",
        "nobody@x.test",
        "",
      ],
      "admin",
    );

    expect([...(found ?? [])].sort()).toEqual([
      "maya@laurent.test",
      "sam@x.test",
    ]);
    expect(sentEmails(fetchMock, 0)).toEqual([
      "maya@laurent.test",
      "sam@x.test",
      "nobody@x.test",
    ]);
  });

  it("sends addresses in batches", async () => {
    const fetchMock = vi.fn(async () => respond({ users: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const emails = Array.from(
      { length: ACCOUNT_LOOKUP_BATCH_SIZE * 2 + 5 },
      (_, index) => `s${index}@x.test`,
    );

    expect(await findEmailsWithAccount(emails, "admin")).toEqual(new Set());
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sentEmails(fetchMock, 0)).toHaveLength(ACCOUNT_LOOKUP_BATCH_SIZE);
  });

  it("makes no request when there is nothing to check", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await findEmailsWithAccount([], "admin")).toEqual(new Set());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gives up with null rather than a partial count past the cap", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const emails = Array.from(
      { length: MAX_ACCOUNT_LOOKUP_EMAILS + 1 },
      (_, index) => `s${index}@x.test`,
    );

    expect(await findEmailsWithAccount(emails, "admin")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null when any batch is refused or the network fails", async () => {
    const emails = Array.from(
      { length: ACCOUNT_LOOKUP_BATCH_SIZE + 1 },
      (_, i) => `s${i}@x.test`,
    );

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(respond({ users: [{ email: "s0@x.test" }] }))
        .mockResolvedValueOnce(respond({}, 403)),
    );
    expect(await findEmailsWithAccount(emails, "admin")).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network");
      }),
    );
    expect(await findEmailsWithAccount(["a@b.c"], "admin")).toBeNull();
  });
});
