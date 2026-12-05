import "server-only";

import { resolveFirebaseEndpoints } from "@/lib/firebase/endpoints";
import { serverFirebaseConfig } from "@/lib/firebase/server-config";
import { ApiError } from "@/lib/api/errors";
import { fetchUpstream } from "@/lib/http/fetch-upstream";
import { DEV_SESSION } from "@/lib/session";

/** Recursive Firestore REST value union used when reading and writing document fields. */
export type FirestoreValue =
  | {
      /** Nested list of Firestore values. Absent means an empty array. */
      arrayValue: { values?: FirestoreValue[] };
    }
  | {
      /** Plain boolean value. */
      booleanValue: boolean;
    }
  | {
      /** Firestore encodes integers as decimal strings, not JSON numbers. */
      integerValue: string;
    }
  | {
      /** Nested field map. Absent means an empty map. */
      mapValue: { fields?: Record<string, FirestoreValue> };
    }
  | {
      /** Full document path, `projects/{id}/databases/(default)/documents/{path}`. */
      referenceValue: string;
    }
  | {
      /** Plain UTF-8 string value. */
      stringValue: string;
    }
  | {
      /** ISO 8601 timestamp string, e.g. `2026-07-18T00:00:00.000Z`. */
      timestampValue: string;
    };

/** Firestore REST field map, keyed by field name. */
export type FirestoreFields = Record<string, FirestoreValue>;

/** Minimal shape of a Firestore REST document response. */
export type FirestoreDocument = {
  /** The document's field values, keyed by field name. Absent on a brand-new, still-empty document. */
  fields?: FirestoreFields;
  /** Full resource path (e.g. `projects/{id}/databases/(default)/documents/users/{uid}`), not a display name. */
  name?: string;
  /**
   * RFC 3339 time of the document's last write, as Firestore returns it. Pass
   * it back to {@link patchFirestoreDocumentIfUnchanged} to write only if
   * nobody wrote in between.
   */
  updateTime?: string;
};

/** Shape of a Firestore REST error response body. */
type FirestoreErrorBody = {
  /** Details of the failed request, when the response was not 2xx. */
  error?: {
    /** Human-readable error message returned by the Firestore REST API. */
    message?: string;
    /**
     * Canonical error status, e.g. `ALREADY_EXISTS`, `FAILED_PRECONDITION`,
     * `PERMISSION_DENIED`. Read by `createFirestoreDocument` to recognise a
     * deliberately-failed write precondition without matching on prose.
     */
    status?: string;
  };
};

/**
 * Firestore REST base URL: Google's cloud, or the local emulator when
 * `FIRESTORE_EMULATOR_HOST` is set. See {@link resolveFirebaseEndpoints}.
 */
const firestoreBaseUrl = () => resolveFirebaseEndpoints().firestore;

/** Builds the Firestore REST URL for a document path, e.g. `users/{uid}`. */
const documentUrl = (path: string) =>
  `${firestoreBaseUrl()}/projects/${serverFirebaseConfig.projectId}/databases/(default)/documents/${path}`;

/** Summarises a JWT's non-secret claims (audience, expiry) for diagnosing rejected tokens. */
const describeToken = (idToken: string): string => {
  try {
    const { aud, exp } = JSON.parse(
      Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString(),
    ) as { aud?: string; exp?: number };

    return `aud=${aud}, exp=${exp ? new Date(exp * 1000).toISOString() : "unknown"}`;
  } catch {
    return "not a decodable JWT";
  }
};

/**
 * A Firestore call that the security rules refused (HTTP 403).
 *
 * A subclass of `Error`, so existing handling is unchanged. It lets a caller
 * tell "the rules said no" from other failures — for example a read of a
 * document that does not exist yet, which the rules cannot evaluate and so deny.
 */
export class FirestorePermissionDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FirestorePermissionDeniedError";
  }
}

/**
 * Builds the error for a failed Firestore call made with a caller's ID token.
 *
 * A 401 means the token itself was rejected, so it becomes an `ApiError(401)`
 * that `withSession` turns into a cleared session, rather than an opaque 500.
 * The dev-bypass placeholder token gets an explicit explanation, since it can
 * never authenticate against Firestore.
 */
const toFirestoreError = (
  response: Response,
  message: string | undefined,
  fallback: string,
  idToken?: string,
): Error => {
  if (response.status === 401 && idToken) {
    if (idToken === DEV_SESSION.idToken) {
      console.error(
        "Firestore rejected the DEV_AUTH_BYPASS placeholder token. The bypass cannot reach Firestore: set DEV_AUTH_BYPASS=false, restart the server and sign in with real credentials.",
      );
    } else {
      console.error(
        `Firestore rejected the ID token (${message ?? "no message"}). Token claims: ${describeToken(idToken)}; expected project: ${serverFirebaseConfig.projectId}`,
      );
    }

    return new ApiError(401, "Unauthorised.");
  }

  if (response.status === 403) {
    return new FirestorePermissionDeniedError(message || fallback);
  }

  return new Error(message || fallback);
};

/** Shape of a Firestore REST `documents:list` response page. */
type FirestoreListResponse = {
  /** Documents on this page. Absent (not `[]`) when the collection is empty. */
  documents?: FirestoreDocument[];
  /** Opaque token for fetching the next page, or absent on the last page. */
  nextPageToken?: string;
};

/**
 * Extracts a document's ID from its full resource `name` path
 * (`.../documents/{collection}/{docId}` → `{docId}`).
 *
 * @param document - A document as returned by any Firestore REST read.
 * @returns The document's ID, or `""` if `name` is absent.
 */
export const getDocumentId = (document: FirestoreDocument): string =>
  document.name?.split("/").pop() ?? "";

/**
 * Lists every document in a Firestore collection via the REST API, transparently
 * paging through `nextPageToken` until the full collection has been fetched.
 *
 * @param collectionPath - Collection path relative to the database root, e.g. `templates`.
 * @param idToken - Firebase ID token used to authorise the request.
 * @returns All documents in the collection, in server-returned order.
 * @throws When any page of the request fails.
 */
export const listFirestoreCollection = async (
  collectionPath: string,
  idToken: string,
): Promise<FirestoreDocument[]> => {
  const documents: FirestoreDocument[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(documentUrl(collectionPath));
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const response = await fetchUpstream(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });

    const page = (await response.json().catch(() => null)) as
      (FirestoreListResponse & FirestoreErrorBody) | null;

    if (!response.ok) {
      throw toFirestoreError(
        response,
        page?.error?.message,
        "Unable to list the requested collection.",
        idToken,
      );
    }

    documents.push(...(page?.documents ?? []));
    pageToken = page?.nextPageToken;
  } while (pageToken);

  return documents;
};

/**
 * Reads a Firestore document via the REST API, authorised with the caller's own ID token.
 *
 * @param path - Document path relative to the database root, e.g. `users/{uid}`.
 * @param idToken - Firebase ID token used to authorise the request (Firestore Security Rules
 *   are evaluated against this token's `uid` claim, not a service-account credential).
 *   Omit it for an unauthenticated read, which only succeeds where the rules
 *   allow a public `get` (the invite preview).
 * @returns The parsed document, or `null` when it does not exist (404).
 * @throws When the request fails for any reason other than a 404.
 */
export const getFirestoreDocument = async (
  path: string,
  idToken?: string,
): Promise<FirestoreDocument | null> => {
  const response = await fetchUpstream(documentUrl(path), {
    headers: idToken
      ? { Authorization: `Bearer ${idToken}` }
      : serverFirebaseConfig.apiKey
        ? { "X-Goog-Api-Key": serverFirebaseConfig.apiKey }
        : {},
  });

  if (response.status === 404) return null;

  const document = (await response.json().catch(() => null)) as
    (FirestoreDocument & FirestoreErrorBody) | null;

  if (!response.ok) {
    throw toFirestoreError(
      response,
      document?.error?.message,
      "Unable to read the requested document.",
      idToken,
    );
  }

  return document;
};

/**
 * Issues Firestore's REST create-or-update `PATCH` and returns the parsed body
 * alongside the raw response, leaving status interpretation to the caller.
 *
 * Exists because the two public writers disagree about what a non-2xx means:
 * `patchFirestoreDocument` treats every one of them as a failure, while
 * `createFirestoreDocument` first has to tell a precondition it asked for from a
 * genuine error.
 */
const writeDocument = async (
  url: string,
  fields: FirestoreFields,
  idToken?: string,
): Promise<{
  body: (FirestoreDocument & FirestoreErrorBody) | null;
  response: Response;
}> => {
  const response = await fetchUpstream(url, {
    body: JSON.stringify({ fields }),
    headers: {
      "Content-Type": "application/json",
      ...(serverFirebaseConfig.apiKey
        ? { "X-Goog-Api-Key": serverFirebaseConfig.apiKey }
        : {}),
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
    },
    method: "PATCH",
  });

  const body = (await response.json().catch(() => null)) as
    (FirestoreDocument & FirestoreErrorBody) | null;

  return { body, response };
};

/**
 * Creates or updates a Firestore document via the REST API.
 *
 * @param path - Document path relative to the database root, e.g. `users/{uid}`.
 * @param fields - Complete set of fields to write.
 * @param idToken - Optional Firebase ID token used to authorise the request.
 * When omitted, Firestore evaluates the request as unauthenticated against its
 * security rules (used only by narrowly scoped public intake routes).
 * @param fieldMask - When provided, restricts the write to only these field paths, leaving all
 *   other existing fields on the document untouched. Omit to overwrite the whole document
 *   (only safe when the document is known not to exist yet, e.g. first-time creation).
 * @throws When the Firestore PATCH request fails.
 */
export const patchFirestoreDocument = async (
  path: string,
  fields: FirestoreFields,
  idToken?: string,
  fieldMask?: string[],
): Promise<FirestoreDocument> => {
  const mask = fieldMask?.length
    ? `?${fieldMask.map((field) => `updateMask.fieldPaths=${field}`).join("&")}`
    : "";

  const { body, response } = await writeDocument(
    `${documentUrl(path)}${mask}`,
    fields,
    idToken,
  );

  if (!response.ok) {
    throw toFirestoreError(
      response,
      body?.error?.message,
      "Unable to write the requested document.",
      idToken,
    );
  }

  return body as FirestoreDocument;
};

/**
 * Canonical Firestore statuses for "you asked me not to overwrite an existing
 * document, and one exists".
 *
 * Both are accepted because the REST API's choice between them is not something
 * this code should depend on — the meaningful signal is that the write was
 * refused for the reason we requested, not which of the two names it was given.
 */
/**
 * Patches a document only if it has not been written since `updateTime` (the
 * value read with it): Firestore's optimistic lock. Use it to take a record
 * over safely when two callers might try at once.
 *
 * @returns The written document, or `null` when someone else wrote first (or
 *   the document is gone), so the caller backs off.
 * @throws Like {@link patchFirestoreDocument} for any other failure.
 */
export const patchFirestoreDocumentIfUnchanged = async (
  path: string,
  fields: FirestoreFields,
  idToken: string,
  fieldMask: string[],
  updateTime: string,
): Promise<FirestoreDocument | null> => {
  const query = [
    ...fieldMask.map((field) => `updateMask.fieldPaths=${field}`),
    `currentDocument.updateTime=${encodeURIComponent(updateTime)}`,
  ].join("&");

  const { body, response } = await writeDocument(
    `${documentUrl(path)}?${query}`,
    fields,
    idToken,
  );

  if (response.ok) return body as FirestoreDocument;

  const status = body?.error?.status;
  if (status === "FAILED_PRECONDITION" || status === "NOT_FOUND") return null;

  throw toFirestoreError(
    response,
    body?.error?.message,
    "Unable to write the requested document.",
    idToken,
  );
};

const DOCUMENT_EXISTS_STATUSES = new Set([
  "ALREADY_EXISTS",
  "FAILED_PRECONDITION",
]);

/**
 * Creates a Firestore document **only if it does not already exist**.
 *
 * `currentDocument.exists=false` turns Firestore's create-or-update `PATCH` into a
 * create-only write: the server itself refuses the request when the document is
 * already there. That is what makes "the first write wins" a database guarantee
 * rather than something the caller arranges with a read-then-write — which two
 * concurrent requests would both sail through, since both would read nothing.
 *
 * Returning `null` rather than throwing for the already-exists case mirrors
 * `getFirestoreDocument`'s treatment of a 404: an absent/present document is an
 * expected answer, not a failure.
 *
 * Note that a caller whose security rules grant `create` but not `update` may see
 * `PERMISSION_DENIED` instead of an exists-status, because rule evaluation and
 * precondition evaluation are both server-side and their order is not contractual.
 * Such a failure is thrown, not folded into `null` — a genuine misconfiguration
 * (rules never deployed) must not be reported to users as "already done". Callers
 * that need to tell those two apart should re-read the document after a throw.
 *
 * @param path - Document path relative to the database root, e.g. `users/{uid}/promoRedemptions/{promoId}`.
 * @param fields - Complete set of fields to write.
 * @param idToken - Firebase ID token used to authorise the request.
 * @returns The created document, or `null` when it already existed and nothing was written.
 * @throws When the write fails for any reason other than the document already existing.
 */
export const createFirestoreDocument = async (
  path: string,
  fields: FirestoreFields,
  idToken: string,
): Promise<FirestoreDocument | null> => {
  const { body, response } = await writeDocument(
    `${documentUrl(path)}?currentDocument.exists=false`,
    fields,
    idToken,
  );

  if (!response.ok) {
    const status = body?.error?.status;

    if (status && DOCUMENT_EXISTS_STATUSES.has(status)) {
      return null;
    }

    throw toFirestoreError(
      response,
      body?.error?.message,
      "Unable to create the requested document.",
      idToken,
    );
  }

  return body as FirestoreDocument;
};

/** One write in an atomic `documents:commit`. */
export type FirestoreWrite = {
  fields: FirestoreFields;
  /**
   * `true` requires the document to exist and `false` requires it not to, so a
   * concurrent request that got there first fails the commit. Omit for an upsert.
   */
  mustExist?: boolean;
  /** Document path relative to the database root. */
  path: string;
};

/**
 * Writes several documents atomically through `documents:commit`: either every
 * write lands or none does.
 *
 * @param writes - The documents to write, each replacing the whole document.
 * @param idToken - Firebase ID token used to authorise the request.
 * @returns `true` when committed, `false` when a `mustExist` precondition failed
 *   and nothing was written.
 * @throws When the commit fails for any other reason.
 */
export const commitFirestoreWrites = async (
  writes: FirestoreWrite[],
  idToken: string,
): Promise<boolean> => {
  const databasePath = `projects/${serverFirebaseConfig.projectId}/databases/(default)/documents`;

  const response = await fetchUpstream(
    `${firestoreBaseUrl()}/${databasePath}:commit`,
    {
      body: JSON.stringify({
        writes: writes.map(({ fields, mustExist, path }) => ({
          ...(mustExist === undefined
            ? {}
            : { currentDocument: { exists: mustExist } }),
          update: { fields, name: `${databasePath}/${path}` },
        })),
      }),
      headers: {
        "Content-Type": "application/json",
        ...(serverFirebaseConfig.apiKey
          ? { "X-Goog-Api-Key": serverFirebaseConfig.apiKey }
          : {}),
        Authorization: `Bearer ${idToken}`,
      },
      method: "POST",
    },
  );

  if (response.ok) return true;

  const body = (await response
    .json()
    .catch(() => null)) as FirestoreErrorBody | null;
  const status = body?.error?.status;

  if (status && DOCUMENT_EXISTS_STATUSES.has(status)) return false;

  throw toFirestoreError(
    response,
    body?.error?.message,
    "Unable to write the requested documents.",
    idToken,
  );
};

/**
 * Writes some fields of an existing document and appends values to one of its
 * arrays in a single commit, like the client SDK's `arrayUnion`.
 *
 * Exists for a caller that cannot read the document first (so cannot rebuild the
 * whole array) but whose rules require the new array to contain the old one: the
 * server applies the append to whatever the array holds when the write lands.
 *
 * @param path - Document path relative to the database root.
 * @param arrayField - Field that receives `values`; created when absent.
 * @param values - Elements to append; ones already present are not repeated.
 * @param fields - Other fields to write. Only these are touched.
 * @param idToken - Firebase ID token used to authorise the request.
 * @returns `true` when written, `false` when the document does not exist.
 * @throws A `FirestorePermissionDeniedError` when the rules refuse, and an
 *   `Error` for any other failure.
 */
export const appendFirestoreArrayElements = async (
  path: string,
  arrayField: string,
  values: FirestoreValue[],
  fields: FirestoreFields,
  idToken: string,
): Promise<boolean> => {
  const databasePath = `projects/${serverFirebaseConfig.projectId}/databases/(default)/documents`;

  const response = await fetchUpstream(
    `${firestoreBaseUrl()}/${databasePath}:commit`,
    {
      body: JSON.stringify({
        writes: [
          {
            currentDocument: { exists: true },
            update: { fields, name: `${databasePath}/${path}` },
            updateMask: { fieldPaths: Object.keys(fields) },
            updateTransforms: [
              {
                appendMissingElements: { values },
                fieldPath: arrayField,
              },
            ],
          },
        ],
      }),
      headers: {
        "Content-Type": "application/json",
        ...(serverFirebaseConfig.apiKey
          ? { "X-Goog-Api-Key": serverFirebaseConfig.apiKey }
          : {}),
        Authorization: `Bearer ${idToken}`,
      },
      method: "POST",
    },
  );

  if (response.ok) return true;

  const body = (await response
    .json()
    .catch(() => null)) as FirestoreErrorBody | null;

  if (
    body?.error?.status === "NOT_FOUND" ||
    body?.error?.status === "FAILED_PRECONDITION"
  ) {
    return false;
  }

  throw toFirestoreError(
    response,
    body?.error?.message,
    "Unable to update the requested document.",
    idToken,
  );
};

/** A single-field filter for `runFirestoreQuery`. */
export type FirestoreQueryFilter = {
  field: string;
  op: "ARRAY_CONTAINS" | "EQUAL" | "GREATER_THAN_OR_EQUAL" | "IN" | "LESS_THAN";
  value: FirestoreValue;
};

/** One sort key for {@link runFirestoreQuery}. `__name__` sorts by document ID. */
export type FirestoreOrder = {
  direction: "ASCENDING" | "DESCENDING";
  field: string;
};

/** The full `referenceValue` for a document, as a query cursor needs it. */
export const toReferenceValue = (path: string): FirestoreValue => ({
  referenceValue: `projects/${serverFirebaseConfig.projectId}/databases/(default)/documents/${path}`,
});

/** The `where` clause for a list of filters: none, one as is, or several joined by AND. */
const toWhere = (filters: FirestoreQueryFilter[]) => {
  const clauses = filters.map((entry) => ({
    fieldFilter: {
      field: { fieldPath: entry.field },
      op: entry.op,
      value: entry.value,
    },
  }));

  if (clauses.length === 0) return {};

  return {
    where:
      clauses.length === 1
        ? clauses[0]
        : { compositeFilter: { filters: clauses, op: "AND" } },
  };
};

/**
 * Runs a query over a top-level collection via `documents:runQuery`. One filter
 * is applied as is; several are combined with AND.
 *
 * Security rules are evaluated against the query itself, so a caller can only
 * run a query the rules would allow for every document it could match. Equality
 * filters on several fields need no composite index.
 *
 * @param collectionId - Top-level collection name, e.g. `sharedDocuments`.
 * @param filter - The condition documents must meet, or a list that all must meet.
 * @param idToken - Firebase ID token used to authorise the request.
 * @param limit - Maximum documents to return.
 * @param orderBy - Sort by one field, or by several in priority order, instead
 *   of the server's order. A range filter (`LESS_THAN`) must be on the first field.
 *   Sorting by a field leaves out documents that do not have it.
 * @param startAfter - Resume after a document: one value for each `orderBy`
 *   field, taken from the last document of the previous page. Needs `orderBy`.
 * @returns The matching documents, in server-returned order, or in `orderBy`
 *   order. An empty `filter` list matches every document.
 * @throws When the request fails, including a `FirestorePermissionDeniedError`.
 */
export const runFirestoreQuery = async (
  collectionId: string,
  filter: FirestoreQueryFilter | FirestoreQueryFilter[],
  idToken: string,
  limit = 200,
  orderBy?: FirestoreOrder | FirestoreOrder[],
  startAfter?: FirestoreValue[],
): Promise<FirestoreDocument[]> => {
  const orders = orderBy === undefined ? [] : [orderBy].flat();
  const response = await fetchUpstream(
    `${firestoreBaseUrl()}/projects/${serverFirebaseConfig.projectId}/databases/(default)/documents:runQuery`,
    {
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          limit,
          ...(orders.length > 0
            ? {
                orderBy: orders.map((order) => ({
                  direction: order.direction,
                  field: { fieldPath: order.field },
                })),
              }
            : {}),
          ...(startAfter
            ? { startAt: { before: false, values: startAfter } }
            : {}),
          ...toWhere(Array.isArray(filter) ? filter : [filter]),
        },
      }),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      method: "POST",
    },
  );

  const body = (await response.json().catch(() => null)) as
    | (FirestoreErrorBody & { length?: undefined })
    | { document?: FirestoreDocument }[]
    | null;

  if (!response.ok || !Array.isArray(body)) {
    throw toFirestoreError(
      response,
      Array.isArray(body) ? undefined : body?.error?.message,
      "Unable to query the requested collection.",
      idToken,
    );
  }

  return body.flatMap((entry) => (entry.document ? [entry.document] : []));
};

/**
 * Counts the documents in a top-level collection that match every filter, using
 * Firestore's server-side `count` aggregation (`documents:runAggregationQuery`).
 *
 * The count is computed in Firestore and only the number comes back, so no
 * document, and no personal data, crosses the wire. It is billed at one read per
 * 1,000 index entries counted (at least one), instead of one read per document.
 * Security rules are evaluated against the query as for {@link runFirestoreQuery}.
 *
 * @param collectionId - Top-level collection name, e.g. `users`.
 * @param filter - Conditions documents must meet, all of them; none counts the whole collection.
 * @param idToken - Firebase ID token used to authorise the request.
 * @returns How many documents match.
 * @throws When the request fails, including a `FirestorePermissionDeniedError`,
 *   or when the reply has no count.
 */
export const countFirestoreDocuments = async (
  collectionId: string,
  filter: FirestoreQueryFilter | FirestoreQueryFilter[],
  idToken: string,
): Promise<number> => {
  const response = await fetchUpstream(
    `${firestoreBaseUrl()}/projects/${serverFirebaseConfig.projectId}/databases/(default)/documents:runAggregationQuery`,
    {
      body: JSON.stringify({
        structuredAggregationQuery: {
          aggregations: [{ alias: "total", count: {} }],
          structuredQuery: {
            from: [{ collectionId }],
            ...toWhere(Array.isArray(filter) ? filter : [filter]),
          },
        },
      }),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      method: "POST",
    },
  );

  const body = (await response.json().catch(() => null)) as
    | (FirestoreErrorBody & { length?: undefined })
    | { result?: { aggregateFields?: { total?: FirestoreValue } } }[]
    | null;

  if (!response.ok || !Array.isArray(body)) {
    throw toFirestoreError(
      response,
      Array.isArray(body) ? undefined : body?.error?.message,
      "Unable to count the requested collection.",
      idToken,
    );
  }

  const total = readInteger(body[0]?.result?.aggregateFields?.total);

  if (total === undefined) {
    throw new Error("Firestore returned no count.");
  }

  return total;
};

/**
 * Deletes a Firestore document via the REST API. Idempotent — a document that does not exist
 * is treated as a successful delete rather than an error.
 *
 * @param path - Document path relative to the database root.
 * @param idToken - Firebase ID token used to authorise the request.
 * @throws When the request fails for any reason other than a 404.
 */
export const deleteFirestoreDocument = async (
  path: string,
  idToken: string,
): Promise<void> => {
  const response = await fetchUpstream(documentUrl(path), {
    headers: { Authorization: `Bearer ${idToken}` },
    method: "DELETE",
  });

  if (!response.ok && response.status !== 404) {
    const document = (await response
      .json()
      .catch(() => null)) as FirestoreErrorBody | null;
    throw toFirestoreError(
      response,
      document?.error?.message,
      "Unable to delete the requested document.",
      idToken,
    );
  }
};

/** Wraps a plain boolean as a Firestore REST `booleanValue` field. */
export const toBooleanValue = (value: boolean): FirestoreValue => ({
  booleanValue: value,
});

/** Wraps a plain string as a Firestore REST `stringValue` field. */
export const toStringValue = (value: string): FirestoreValue => ({
  stringValue: value,
});

/** Wraps a `Date` (defaulting to now) as a Firestore REST `timestampValue` field. */
export const toTimestampValue = (date: Date = new Date()): FirestoreValue => ({
  timestampValue: date.toISOString(),
});

/** Wraps a number as a Firestore REST `integerValue` field (Firestore encodes integers as strings). */
export const toIntegerValue = (value: number): FirestoreValue => ({
  integerValue: String(value),
});

/** Wraps a list of Firestore values as an `arrayValue` field. */
export const toArrayValue = (values: FirestoreValue[]): FirestoreValue => ({
  arrayValue: { values },
});

/** Wraps a field map as a nested Firestore `mapValue` field. */
export const toMapValue = (fields: FirestoreFields): FirestoreValue => ({
  mapValue: { fields },
});

/** Reads a `booleanValue` field, or `undefined` if the value is absent or a different variant. */
export const readBoolean = (
  value: FirestoreValue | undefined,
): boolean | undefined =>
  value && "booleanValue" in value ? value.booleanValue : undefined;

/** Reads a `stringValue` field, or `undefined` if the value is absent or a different variant. */
export const readString = (
  value: FirestoreValue | undefined,
): string | undefined =>
  value && "stringValue" in value ? value.stringValue : undefined;

/** Reads a `timestampValue` field as its raw ISO 8601 string, or `undefined` if absent. */
export const readTimestamp = (
  value: FirestoreValue | undefined,
): string | undefined =>
  value && "timestampValue" in value ? value.timestampValue : undefined;

/** Reads an `integerValue` field as a `number`, or `undefined` if absent. */
export const readInteger = (
  value: FirestoreValue | undefined,
): number | undefined =>
  value && "integerValue" in value ? Number(value.integerValue) : undefined;

/** Reads an `arrayValue` field's values, or `[]` if absent. */
export const readArray = (
  value: FirestoreValue | undefined,
): FirestoreValue[] =>
  value && "arrayValue" in value ? (value.arrayValue.values ?? []) : [];

/** Reads a `mapValue` field's nested fields, or `{}` if absent. */
export const readMap = (value: FirestoreValue | undefined): FirestoreFields =>
  value && "mapValue" in value ? (value.mapValue.fields ?? {}) : {};

/**
 * Adds `by` to an integer field atomically (Firestore's `increment`
 * transform), and writes `fields` in the same commit. Concurrent callers each
 * add their own amount instead of overwriting one another's total.
 *
 * @param fields - Other fields to set at the same time; only these are touched.
 * @throws Like {@link commitFirestoreWrites} when the write is refused.
 */
export const incrementFirestoreField = async (
  path: string,
  field: string,
  by: number,
  fields: FirestoreFields,
  idToken: string,
): Promise<void> => {
  const databasePath = `projects/${serverFirebaseConfig.projectId}/databases/(default)/documents`;

  const response = await fetchUpstream(
    `${firestoreBaseUrl()}/${databasePath}:commit`,
    {
      body: JSON.stringify({
        writes: [
          {
            currentDocument: { exists: true },
            update: { fields, name: `${databasePath}/${path}` },
            updateMask: { fieldPaths: Object.keys(fields) },
            updateTransforms: [
              { fieldPath: field, increment: { integerValue: String(by) } },
            ],
          },
        ],
      }),
      headers: {
        "Content-Type": "application/json",
        ...(serverFirebaseConfig.apiKey
          ? { "X-Goog-Api-Key": serverFirebaseConfig.apiKey }
          : {}),
        Authorization: `Bearer ${idToken}`,
      },
      method: "POST",
    },
  );

  if (response.ok) return;

  const body = (await response
    .json()
    .catch(() => null)) as FirestoreErrorBody | null;

  throw toFirestoreError(
    response,
    body?.error?.message,
    "Unable to write the requested document.",
    idToken,
  );
};
