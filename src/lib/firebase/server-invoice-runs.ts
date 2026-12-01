import "server-only";

import { randomUUID } from "node:crypto";

import type {
  InvoiceRecord,
  InvoiceSendStatus,
} from "@/lib/admin/invoices/subscriber-billing";
import type { InvoiceRun } from "@/lib/admin/invoices/subscriber-invoice";
import type { SaveInvoiceRunInput } from "@/lib/api/invoice-run-schema";
import {
  createFirestoreDocument,
  type FirestoreDocument,
  FirestorePermissionDeniedError,
  type FirestoreFields,
  getDocumentId,
  getFirestoreDocument,
  incrementFirestoreField,
  listFirestoreCollection,
  patchFirestoreDocument,
  patchFirestoreDocumentIfUnchanged,
  readInteger,
  readMap,
  readString,
  readTimestamp,
  toIntegerValue,
  toMapValue,
  toStringValue,
  toTimestampValue,
} from "@/lib/firebase/server-firestore";

/**
 * Invoice runs and their send records in Firestore, over REST with the
 * caller's ID token (a superadmin's, or the billing account's in the cron
 * route). `firestore.rules` allows superadmins only.
 *
 * - `invoiceRuns/{runId}`: one run (see `InvoiceRun`).
 * - `invoiceRuns/{runId}/sends/{issueDay}_{uid}`: one invoice emailed. Creating
 *   it is the claim that stops a retried send billing someone twice.
 */

const RUNS = "invoiceRuns";

const runPath = (runId: string) => `${RUNS}/${runId}`;

export type { InvoiceSendStatus } from "@/lib/admin/invoices/subscriber-billing";

/** Tries per invoice before a `failed` record is left for a person to check. */
export const MAX_INVOICE_SEND_ATTEMPTS = 3;

/** How long a claim may stay `pending` before it counts as stuck, in milliseconds. */
export const INVOICE_CLAIM_LEASE_MS = 15 * 60_000;

/**
 * What to do with one subscriber's invoice.
 * - `send`: email it, with this number (the one stored on the record).
 * - `skip`: leave it; `reason` says why.
 *   - `sent`, `undeliverable`: already final.
 *   - `in-progress`: another send holds it right now.
 *   - `needs-review`: stuck in `pending`, or out of attempts.
 */
export type InvoiceClaim =
  | { invoiceNumber: string; kind: "send" }
  | {
      kind: "skip";
      reason: "in-progress" | "needs-review" | "sent" | "undeliverable";
    };

const readNumberOr = (
  value: Parameters<typeof readInteger>[0],
  fallback: number,
) => readInteger(value) ?? fallback;

/** An RFC 3339 timestamp field as epoch milliseconds, or `null` when absent. */
const readMillis = (
  value: Parameters<typeof readTimestamp>[0],
): number | null => {
  const text = readTimestamp(value);
  const millis = text ? Date.parse(text) : Number.NaN;
  return Number.isFinite(millis) ? millis : null;
};

const toStringMap = (fields: FirestoreFields): Record<string, string> =>
  Object.fromEntries(
    Object.entries(fields).flatMap(([key, value]) => {
      const text = readString(value);
      return text === undefined ? [] : [[key, text]];
    }),
  );

const toRun = (document: FirestoreDocument): InvoiceRun => {
  const fields = document.fields ?? {};
  const audience = readString(fields.audience);
  const schedule = readString(fields.schedule);

  return {
    audience: audience === "gold" || audience === "silver" ? audience : "all",
    dayOfMonth: readNumberOr(fields.dayOfMonth, 1),
    dueInDays: readNumberOr(fields.dueInDays, 14),
    id: getDocumentId(document),
    lastIssueDay: readString(fields.lastIssueDay) ?? "",
    lastSentAt: readMillis(fields.lastSentAt),
    name: readString(fields.name) ?? "",
    numberPrefix: readString(fields.numberPrefix) ?? "DOK-",
    schedule: schedule === "now" || schedule === "once" ? schedule : "monthly",
    sentCount: readNumberOr(fields.sentCount, 0),
    startsOn: readString(fields.startsOn) ?? "",
    state: readString(fields.state) === "published" ? "published" : "draft",
    templateId: readString(fields.templateId) ?? "",
    updatedAt: readMillis(fields.updatedAt) ?? 0,
    values: toStringMap(readMap(fields.values)),
  };
};

const inputFields = (input: SaveInvoiceRunInput): FirestoreFields => ({
  audience: toStringValue(input.audience),
  dayOfMonth: toIntegerValue(input.dayOfMonth),
  dueInDays: toIntegerValue(input.dueInDays),
  name: toStringValue(input.name),
  numberPrefix: toStringValue(input.numberPrefix),
  schedule: toStringValue(input.schedule),
  startsOn: toStringValue(input.startsOn),
  state: toStringValue(input.state),
  templateId: toStringValue(input.templateId),
  updatedAt: toTimestampValue(),
  values: toMapValue(
    Object.fromEntries(
      Object.entries(input.values).map(([key, value]) => [
        key,
        toStringValue(value),
      ]),
    ),
  ),
});

/** Every run, most recently saved first. */
export const listInvoiceRuns = async (idToken: string): Promise<InvoiceRun[]> =>
  (await listFirestoreCollection(RUNS, idToken))
    .map(toRun)
    .sort((a, b) => b.updatedAt - a.updatedAt);

/** One run, or `null` when there is none with that ID. */
export const getInvoiceRun = async (
  runId: string,
  idToken: string,
): Promise<InvoiceRun | null> => {
  const document = await getFirestoreDocument(runPath(runId), idToken);
  return document ? toRun(document) : null;
};

/** Creates a run with a new random ID and an empty send history. */
export const createInvoiceRunDocument = async (
  input: SaveInvoiceRunInput,
  idToken: string,
): Promise<InvoiceRun> => {
  const runId = `run_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
  const document = await createFirestoreDocument(
    runPath(runId),
    {
      ...inputFields(input),
      lastIssueDay: toStringValue(""),
      sentCount: toIntegerValue(0),
    },
    idToken,
  );

  if (!document) throw new Error("Invoice run ID collided.");
  return toRun(document);
};

/**
 * Saves what the editor may change on a run. The send history
 * (`lastIssueDay`, `lastSentAt`, `sentCount`) is left out of the mask, so an
 * edit can never touch it.
 */
export const updateInvoiceRunDocument = async (
  runId: string,
  input: SaveInvoiceRunInput,
  idToken: string,
): Promise<InvoiceRun> => {
  const fields = inputFields(input);
  const document = await patchFirestoreDocument(
    runPath(runId),
    fields,
    idToken,
    Object.keys(fields),
  );

  return toRun(document);
};

/**
 * Records that a send finished: when, how many went out (added atomically, so
 * overlapping sends never lose each other's count) and, once a day is fully
 * handled, its issue day.
 *
 * @param issueDay - The day to record as sent, or `null` to leave
 *   `lastIssueDay` as it is (some invoices still need another try).
 */
export const markInvoiceRunSent = async (
  runId: string,
  issueDay: string | null,
  sent: number,
  idToken: string,
): Promise<void> => {
  await incrementFirestoreField(
    runPath(runId),
    "sentCount",
    sent,
    {
      lastSentAt: toTimestampValue(),
      ...(issueDay ? { lastIssueDay: toStringValue(issueDay) } : {}),
    },
    idToken,
  );
};

/** What a claim stores about the invoice, so the history shows it later. */
export type InvoiceClaimDetails = {
  /** The total as emailed, e.g. "$12.00". */
  amount: string;
  number: string;
  /** The plan billed, e.g. "silver". */
  plan: string;
};

const SEND_STATUSES: InvoiceSendStatus[] = [
  "failed",
  "pending",
  "sent",
  "undeliverable",
];

const toRecord = (
  runId: string,
  document: FirestoreDocument,
): InvoiceRecord => {
  const fields = document.fields ?? {};
  const status = readString(fields.status) as InvoiceSendStatus | undefined;

  return {
    amount: readString(fields.amount) ?? "",
    invoiceNumber: readString(fields.invoiceNumber) ?? "",
    issueDay: readString(fields.issueDay) ?? "",
    paidAt: readMillis(fields.paidAt),
    paidBy: readString(fields.paidBy) ?? "",
    paymentNote: readString(fields.paymentNote) ?? "",
    plan: readString(fields.plan) ?? "",
    runId,
    settledAt: readMillis(fields.settledAt),
    status: status && SEND_STATUSES.includes(status) ? status : "pending",
    uid: readString(fields.uid) ?? "",
  };
};

/**
 * Every invoice the given runs have emailed (or tried to), newest first: the
 * billing history the portal shows while payments are checked by hand.
 *
 * Reads each run's `sends` subcollection in parallel. That grows by one record
 * per subscriber per month, which is fine at today's size; past a few thousand
 * records it should become a paged query.
 *
 * @param uid - Only this account's invoices, when given.
 */
export const listInvoiceRecords = async (
  runIds: readonly string[],
  idToken: string,
  uid?: string,
): Promise<InvoiceRecord[]> => {
  const lists = await Promise.all(
    runIds.map(async (runId) =>
      (await listFirestoreCollection(`${runPath(runId)}/sends`, idToken)).map(
        (document) => toRecord(runId, document),
      ),
    ),
  );

  return lists
    .flat()
    .filter((record) => !uid || record.uid === uid)
    .sort(
      (a, b) =>
        b.issueDay.localeCompare(a.issueDay) ||
        a.invoiceNumber.localeCompare(b.invoiceNumber),
    );
};

/**
 * What happened when {@link setInvoicePayment} ran.
 * - `updated`: the record now carries (or no longer carries) the payment.
 * - `not-found`: no invoice with that run and ID.
 * - `not-sent`: the invoice never went out, so it cannot be paid.
 */
export type InvoicePaymentResult =
  | { kind: "not-found" }
  | { kind: "not-sent" }
  | { invoice: InvoiceRecord; kind: "updated" };

/**
 * Marks a sent invoice paid, or takes the mark off again.
 *
 * Payments are checked by hand (no payment system yet), so this only records
 * who said it was paid, when, and an optional note such as a bank reference.
 * The rules allow these three fields to change on a `sent` record and nothing
 * else, and `paidBy` must be the caller. Unmarking deletes the three fields.
 *
 * @param payment - `{ note }` to mark paid, `null` to mark unpaid.
 * @param paidBy - The signed-in superadmin's UID.
 */
export const setInvoicePayment = async (
  runId: string,
  sendId: string,
  payment: { note: string } | null,
  paidBy: string,
  idToken: string,
): Promise<InvoicePaymentResult> => {
  const path = `${runPath(runId)}/sends/${sendId}`;
  const existing = await getFirestoreDocument(path, idToken);

  if (!existing) return { kind: "not-found" };
  if (readString(existing.fields?.status) !== "sent") {
    return { kind: "not-sent" };
  }

  const document = await patchFirestoreDocument(
    path,
    payment
      ? {
          paidAt: toTimestampValue(),
          paidBy: toStringValue(paidBy),
          paymentNote: toStringValue(payment.note),
        }
      : {},
    idToken,
    ["paidAt", "paidBy", "paymentNote"],
  );

  return { invoice: toRecord(runId, document), kind: "updated" };
};

const sendPath = (runId: string, issueDay: string, uid: string) =>
  `${runPath(runId)}/sends/${issueDay}_${uid}`;

/**
 * Claims one subscriber's invoice for one issue day before it is emailed, so
 * no two sends ever email it twice.
 *
 * - A new record is created as `pending` (creation fails if it exists, so only
 *   one caller wins).
 * - A `failed` record is taken back to `pending` only if nobody wrote it since
 *   it was read (`patchFirestoreDocumentIfUnchanged`), and keeps its number.
 * - Anything else is skipped; see {@link InvoiceClaim}.
 *
 * @param invoice - What the new record stores: number, plan and total. A
 *   retried record keeps the number it was first given.
 * @param now - Epoch milliseconds, for the lease check.
 */
export const claimInvoiceSend = async (
  runId: string,
  issueDay: string,
  uid: string,
  invoice: InvoiceClaimDetails,
  idToken: string,
  now: number = Date.now(),
): Promise<InvoiceClaim> => {
  const path = sendPath(runId, issueDay, uid);
  const created = await createFirestoreDocument(
    path,
    {
      amount: toStringValue(invoice.amount),
      attempts: toIntegerValue(1),
      claimedAt: toTimestampValue(new Date(now)),
      createdAt: toTimestampValue(new Date(now)),
      invoiceNumber: toStringValue(invoice.number),
      issueDay: toStringValue(issueDay),
      plan: toStringValue(invoice.plan),
      status: toStringValue("pending"),
      uid: toStringValue(uid),
    },
    idToken,
  );

  if (created) return { invoiceNumber: invoice.number, kind: "send" };

  const existing = await getFirestoreDocument(path, idToken);
  const fields = existing?.fields ?? {};
  const status = readString(fields.status);

  if (status === "sent" || status === "undeliverable") {
    return { kind: "skip", reason: status };
  }

  if (status === "pending") {
    const claimedAt = readMillis(fields.claimedAt) ?? 0;
    return {
      kind: "skip",
      reason:
        now - claimedAt < INVOICE_CLAIM_LEASE_MS
          ? "in-progress"
          : "needs-review",
    };
  }

  const attempts = readNumberOr(fields.attempts, 1);
  if (attempts >= MAX_INVOICE_SEND_ATTEMPTS || !existing?.updateTime) {
    return { kind: "skip", reason: "needs-review" };
  }

  const reclaimed = await patchFirestoreDocumentIfUnchanged(
    path,
    {
      attempts: toIntegerValue(attempts + 1),
      claimedAt: toTimestampValue(new Date(now)),
      status: toStringValue("pending"),
    },
    idToken,
    ["attempts", "claimedAt", "status"],
    existing.updateTime,
  );

  return reclaimed
    ? {
        invoiceNumber: readString(fields.invoiceNumber) || invoice.number,
        kind: "send",
      }
    : { kind: "skip", reason: "in-progress" };
};

/**
 * Stores how a claimed send ended. If the record is already final (another
 * send settled it first), the rules refuse the write and this leaves it be.
 */
export const settleInvoiceSend = async (
  runId: string,
  issueDay: string,
  uid: string,
  status: Exclude<InvoiceSendStatus, "pending">,
  idToken: string,
): Promise<void> => {
  try {
    await patchFirestoreDocument(
      sendPath(runId, issueDay, uid),
      {
        settledAt: toTimestampValue(),
        status: toStringValue(status),
      },
      idToken,
      ["settledAt", "status"],
    );
  } catch (error) {
    if (!(error instanceof FirestorePermissionDeniedError)) throw error;
    console.warn(`[invoices] run ${runId}: send record was already settled`);
  }
};
