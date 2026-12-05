import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.FIREBASE_API_KEY = "test-key";
  process.env.FIREBASE_PROJECT_ID = "test-project";
});

import {
  countFirestoreDocuments,
  runFirestoreQuery,
  toReferenceValue,
  toStringValue,
} from "./server-firestore";

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const sentBody = (fetchMock: ReturnType<typeof vi.fn>) =>
  JSON.parse(
    (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string,
  );

beforeEach(() => {
  vi.stubEnv("FIRESTORE_EMULATOR_HOST", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("countFirestoreDocuments", () => {
  const roleFilter = {
    field: "role",
    op: "EQUAL",
    value: toStringValue("gold"),
  } as const;

  it("asks for a server-side count and returns only the number", async () => {
    const fetchMock = vi.fn(async () =>
      respond([
        { result: { aggregateFields: { total: { integerValue: "42" } } } },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await countFirestoreDocuments("users", roleFilter, "token")).toBe(
      42,
    );

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toContain("/documents:runAggregationQuery");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer token",
    );
    expect(sentBody(fetchMock)).toEqual({
      structuredAggregationQuery: {
        aggregations: [{ alias: "total", count: {} }],
        structuredQuery: {
          from: [{ collectionId: "users" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "role" },
              op: "EQUAL",
              value: { stringValue: "gold" },
            },
          },
        },
      },
    });
  });

  it("counts the whole collection with no filter and joins several with AND", async () => {
    const fetchMock = vi.fn(async () =>
      respond([
        { result: { aggregateFields: { total: { integerValue: "0" } } } },
      ]),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await countFirestoreDocuments("users", [], "token")).toBe(0);
    expect(
      sentBody(fetchMock).structuredAggregationQuery.structuredQuery,
    ).not.toHaveProperty("where");

    fetchMock.mockClear();
    await countFirestoreDocuments("users", [roleFilter, roleFilter], "token");
    expect(
      sentBody(fetchMock).structuredAggregationQuery.structuredQuery.where
        .compositeFilter.op,
    ).toBe("AND");
  });

  it("throws when Firestore refuses the query", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        respond(
          { error: { message: "denied", status: "PERMISSION_DENIED" } },
          403,
        ),
      ),
    );

    await expect(
      countFirestoreDocuments("users", [], "token"),
    ).rejects.toThrow();
  });

  it("throws when the reply has no count", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => respond([{}])),
    );

    await expect(countFirestoreDocuments("users", [], "token")).rejects.toThrow(
      "no count",
    );
  });
});

describe("runFirestoreQuery", () => {
  it("sends no where for an empty filter and the order when given", async () => {
    const fetchMock = vi.fn(async () => respond([]));
    vi.stubGlobal("fetch", fetchMock);

    await runFirestoreQuery("auditLog", [], "token", 50, {
      direction: "DESCENDING",
      field: "at",
    });

    const query = sentBody(fetchMock).structuredQuery;
    expect(query).not.toHaveProperty("where");
    expect(query.orderBy).toEqual([
      { direction: "DESCENDING", field: { fieldPath: "at" } },
    ]);
    expect(query.limit).toBe(50);
  });

  it("sorts by several fields and resumes after a cursor", async () => {
    const fetchMock = vi.fn(async () => respond([]));
    vi.stubGlobal("fetch", fetchMock);

    await runFirestoreQuery(
      "users",
      [],
      "token",
      51,
      [
        { direction: "DESCENDING", field: "createdAt" },
        { direction: "DESCENDING", field: "__name__" },
      ],
      [
        { timestampValue: "2026-01-01T00:00:00.000Z" },
        toReferenceValue("users/u2"),
      ],
    );

    const query = sentBody(fetchMock).structuredQuery;
    expect(
      query.orderBy.map(
        (order: { field: { fieldPath: string } }) => order.field.fieldPath,
      ),
    ).toEqual(["createdAt", "__name__"]);
    expect(query.startAt.before).toBe(false);
    expect(query.startAt.values[0]).toEqual({
      timestampValue: "2026-01-01T00:00:00.000Z",
    });
    expect(query.startAt.values[1].referenceValue).toMatch(
      /^projects\/test-project\/databases\/\(default\)\/documents\/users\/u2$/,
    );
  });
});
