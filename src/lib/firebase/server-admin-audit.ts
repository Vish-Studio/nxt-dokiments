import "server-only";

import { describeAdminRequest } from "@/lib/admin/audit/describe-request";
import type { AuthenticatedSession } from "@/lib/api/with-session";
import {
  createFirestoreDocument,
  type FirestoreDocument,
  getDocumentId,
  readBoolean,
  readString,
  readTimestamp,
  runFirestoreQuery,
  toBooleanValue,
  toStringValue,
  toTimestampValue,
} from "@/lib/firebase/server-firestore";
import type {
  AdminAuditArea,
  AdminAuditEntry,
  AdminAuditPage,
} from "@/types/admin";

/** How many entries one page of the audit log holds. */
export const AUDIT_PAGE_SIZE = 50;

const areaNames: AdminAuditArea[] = [
  "Feedback",
  "Invoices",
  "Newsletter",
  "System",
  "Users",
];

/**
 * Records one admin request in `auditLog/{id}`.
 *
 * Writes as the administrator, so `firestore.rules` is the gate: only a
 * superadmin can create an entry, and nobody can change or delete one. What is
 * stored comes from {@link describeAdminRequest}: the method, an area, an
 * action and an ID from the URL. Bodies, tokens and email addresses never reach
 * it.
 *
 * Never throws. A failed audit write is logged (without the administrator's
 * details) and must not fail or slow the request it describes, so call it from
 * `after()`.
 *
 * @param request - The admin request being recorded.
 * @param session - The superadmin's session, whose token authorises the write.
 * @returns Resolves when the write has finished or failed; `false` means it
 *   was skipped because the path is not recorded, or the write failed.
 */
export const recordAdminAction = async (
  request: Request,
  session: AuthenticatedSession,
): Promise<boolean> => {
  const described = describeAdminRequest(
    request.method,
    new URL(request.url).pathname,
  );

  if (!described) return false;

  try {
    await createFirestoreDocument(
      `auditLog/${crypto.randomUUID()}`,
      {
        action: toStringValue(described.action),
        adminName: toStringValue(session.user.displayName.slice(0, 120)),
        adminUid: toStringValue(session.user.uid),
        area: toStringValue(described.area),
        at: toTimestampValue(),
        isDestructive: toBooleanValue(described.isDestructive),
        method: toStringValue(request.method.toUpperCase()),
        target: toStringValue(described.target),
      },
      session.idToken,
    );

    return true;
  } catch (error) {
    console.error(
      "[audit] could not record an admin action:",
      error instanceof Error ? error.name : "unknown error",
    );

    return false;
  }
};

const parseEntry = (document: FirestoreDocument): AdminAuditEntry | null => {
  const fields = document.fields ?? {};
  const area = readString(fields.area) as AdminAuditArea | undefined;
  const at = readTimestamp(fields.at);

  if (!area || !areaNames.includes(area) || !at) return null;

  return {
    action: readString(fields.action) ?? "",
    adminName: readString(fields.adminName) ?? "",
    adminUid: readString(fields.adminUid) ?? "",
    area,
    at: new Date(at).getTime(),
    id: getDocumentId(document),
    isDestructive: readBoolean(fields.isDestructive) ?? false,
    method: readString(fields.method) ?? "",
    target: readString(fields.target) ?? "",
  };
};

/**
 * One page of the audit log, newest first.
 *
 * Pages by timestamp rather than offset, so reading page N costs `AUDIT_PAGE_SIZE`
 * reads however far back it is, not N pages of them.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @param before - Epoch milliseconds; only entries strictly older are returned.
 *   Omit for the newest page.
 * @returns The entries and the cursor for the next page, or `null` when the
 *   log has no older entries. Documents that do not look like an entry are skipped.
 * @throws `FirestorePermissionDeniedError` for anyone but a superadmin.
 */
export const listAuditEntries = async (
  idToken: string,
  before?: number,
): Promise<AdminAuditPage> => {
  const documents = await runFirestoreQuery(
    "auditLog",
    before === undefined
      ? []
      : [
          {
            field: "at",
            op: "LESS_THAN",
            value: toTimestampValue(new Date(before)),
          },
        ],
    idToken,
    AUDIT_PAGE_SIZE,
    { direction: "DESCENDING", field: "at" },
  );
  const entries = documents.flatMap((document) => parseEntry(document) ?? []);

  return {
    entries,
    nextCursor:
      documents.length === AUDIT_PAGE_SIZE && entries.length > 0
        ? entries[entries.length - 1].at
        : null,
  };
};
