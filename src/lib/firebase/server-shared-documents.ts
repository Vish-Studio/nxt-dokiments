import "server-only";

import { ApiError } from "@/lib/api/errors";
import {
  commitFirestoreWrites,
  FirestorePermissionDeniedError,
  getDocumentId,
  getFirestoreDocument,
  listFirestoreCollection,
  patchFirestoreDocument,
  runFirestoreQuery,
  readArray,
  readBoolean,
  readMap,
  readString,
  readTimestamp,
  toArrayValue,
  toBooleanValue,
  toMapValue,
  toStringValue,
  toTimestampValue,
  type FirestoreDocument,
  type FirestoreFields,
  type FirestoreValue,
} from "@/lib/firebase/server-firestore";
import {
  brandingField,
  parseShowLogo,
  showLogoField,
  getDocument,
  parseDocumentBranding,
  parseTemplateSnapshot,
  toTemplateSnapshotValue,
} from "@/lib/firebase/server-documents";
import { normaliseEmail } from "@/lib/sharing/email";
import { canShareWith } from "@/lib/sharing/policy";
import {
  isSignableDocument,
  requiresSenderSignature,
  RECIPIENT_SIGNATURE_KEY,
} from "@/lib/sharing/signable";
import { senderSignatureOf } from "@/lib/sharing/signatures";
import { shareApiError } from "@/lib/sharing/server-guard";
import {
  activeRecipient,
  resolveRecipientStatus,
} from "@/lib/sharing/share-activity";
import type { AuthSession } from "@/types/auth";
import {
  shareRecipientStatuses,
  type ShareLedgerEntry,
  type ShareRecipient,
  type ShareRecipientStatus,
  type ShareSignature,
  type ShareView,
  type SharedDocument,
} from "@/types/sharing";

/** Top-level collection holding every shared document. */
export const sharedDocumentsPath = "sharedDocuments";

/** Path of one shared document, e.g. `sharedDocuments/{id}`. */
export const sharedDocumentPath = (id: string) =>
  `${sharedDocumentsPath}/${id}`;

/** Path of an owner's sharing ledger collection, `users/{uid}/shareRecipients`. */
export const shareLedgerPath = (uid: string) => `users/${uid}/shareRecipients`;

/**
 * Path of one ledger entry. Entries are keyed by the normalised address itself,
 * so the address is normalised here and callers cannot create near-duplicates.
 */
export const shareLedgerEntryPath = (uid: string, email: string) =>
  `${shareLedgerPath(uid)}/${normaliseEmail(email)}`;

/** Reads a Firestore timestamp as epoch milliseconds, or `0` when absent or unparsable. */
const toMillis = (value: FirestoreValue | undefined) =>
  Date.parse(readTimestamp(value) ?? "") || 0;

/** Wraps a list of strings as a Firestore `arrayValue`. */
const toStringArray = (values: string[]) =>
  toArrayValue(values.map(toStringValue));

/** Serialises one recipient; `revokedAt`, `signedAt` and `uid` are omitted until known. */
const serialiseRecipient = (recipient: ShareRecipient) =>
  toMapValue({
    email: toStringValue(recipient.email),
    invitedAt: toTimestampValue(new Date(recipient.invitedAt)),
    status: toStringValue(recipient.status),
    ...(recipient.emailedAt?.length
      ? {
          emailedAt: toArrayValue(
            recipient.emailedAt.map((at) => toTimestampValue(new Date(at))),
          ),
        }
      : {}),
    ...(recipient.revokedAt === undefined
      ? {}
      : { revokedAt: toTimestampValue(new Date(recipient.revokedAt)) }),
    ...(recipient.signedAt === undefined
      ? {}
      : { signedAt: toTimestampValue(new Date(recipient.signedAt)) }),
    ...(recipient.uid ? { uid: toStringValue(recipient.uid) } : {}),
  });

/** Deserialises one recipient, treating an unknown stored status as `pending`. */
const parseRecipient = (value: FirestoreValue): ShareRecipient => {
  const fields = readMap(value);
  const status = readString(fields.status);

  const emailedAt = readArray(fields.emailedAt).map(toMillis);

  return {
    email: readString(fields.email) ?? "",
    emailedAt: emailedAt.length ? emailedAt : undefined,
    invitedAt: toMillis(fields.invitedAt),
    revokedAt: fields.revokedAt ? toMillis(fields.revokedAt) : undefined,
    signedAt: fields.signedAt ? toMillis(fields.signedAt) : undefined,
    status: shareRecipientStatuses.includes(status as ShareRecipientStatus)
      ? (status as ShareRecipientStatus)
      : "pending",
    uid: readString(fields.uid),
  };
};

/** Serialises a signature, normalising the signer's address. */
const serialiseSignature = (signature: ShareSignature) =>
  toMapValue({
    email: toStringValue(normaliseEmail(signature.email)),
    signedAt: toTimestampValue(new Date(signature.signedAt)),
    type: toStringValue(signature.type),
    value: toStringValue(signature.value),
  });

/** Serialises the `signatures` map, keyed by the signer's uid. */
const serialiseSignatures = (signatures: Record<string, ShareSignature>) =>
  toMapValue(
    Object.fromEntries(
      Object.entries(signatures).map(([uid, signature]) => [
        uid,
        serialiseSignature(signature),
      ]),
    ),
  );

/** Deserialises a signature. */
const parseSignature = (value: FirestoreValue): ShareSignature => {
  const fields = readMap(value);
  return {
    email: readString(fields.email) ?? "",
    signedAt: toMillis(fields.signedAt),
    type: "typed",
    value: readString(fields.value) ?? "",
  };
};

/** Serialises the `views` map, keyed by the viewer's uid. */
const serialiseViews = (views: Record<string, ShareView>) =>
  toMapValue(
    Object.fromEntries(
      Object.entries(views).map(([uid, view]) => [
        uid,
        toMapValue({
          email: toStringValue(normaliseEmail(view.email)),
          viewedAt: toTimestampValue(new Date(view.viewedAt)),
        }),
      ]),
    ),
  );

/** Deserialises the `views` map. */
const parseViews = (value: FirestoreValue | undefined) =>
  Object.fromEntries(
    Object.entries(readMap(value)).map(([uid, entry]) => {
      const fields = readMap(entry);
      return [
        uid,
        {
          email: readString(fields.email) ?? "",
          viewedAt: toMillis(fields.viewedAt),
        },
      ];
    }),
  );

/**
 * The recipients who still have access, i.e. everyone who is not revoked.
 * Revoking removes a recipient from the flat arrays the rules read, which is
 * what ends their access immediately.
 */
const withAccess = (recipients: ShareRecipient[]) =>
  recipients.filter((recipient) => recipient.status !== "revoked");

/**
 * The uids written to `recipientUids`: those already stored (a recipient who
 * accepted an invite link added their own) plus any known on `recipients`. Empty
 * once nobody has access, so a revoke always clears the list.
 */
const linkedUids = (
  document: Pick<SharedDocument, "recipientUids" | "recipients">,
): string[] => {
  const active = withAccess(document.recipients);
  if (!active.length) return [];

  return [
    ...new Set([
      ...(document.recipientUids ?? []),
      ...active.flatMap((recipient) => (recipient.uid ? [recipient.uid] : [])),
    ]),
  ];
};

/**
 * Serialises a shared document for a Firestore write.
 *
 * Besides `recipients`, it writes `recipientEmails` and `recipientUids` as flat
 * string arrays. Security rules cannot look inside an array of maps, so they
 * authorise against these two. `recipientEmails` is always derived from
 * `recipients`; `recipientUids` is too, plus the uids already stored, because a
 * recipient who accepts an invite link adds their own and an owner write must not
 * undo it. Revoked recipients stay in `recipients` for the audit trail but are
 * left out of both arrays.
 *
 * `templateSnapshot` is passed in already serialised, since the document module
 * that owns that format is the one that knows how to build it. `branding` is
 * written whenever the copy has a logo: a re-share rewrites the whole copy,
 * and the rules refuse a write that drops it.
 */
export const toSharedDocumentFields = (
  document: Omit<SharedDocument, "id" | "templateSnapshot">,
  templateSnapshot?: FirestoreValue,
): FirestoreFields => ({
  ...brandingField(document.branding),
  ...showLogoField(document.showLogo),
  createdAt: toTimestampValue(new Date(document.createdAt)),
  locked: toBooleanValue(document.locked),
  name: toStringValue(document.name),
  ownerEmail: toStringValue(document.ownerEmail),
  ownerId: toStringValue(document.ownerId),
  ownerName: toStringValue(document.ownerName),
  recipientEmails: toStringArray(
    withAccess(document.recipients).map((recipient) => recipient.email),
  ),
  recipientUids: toStringArray(linkedUids(document)),
  recipients: toArrayValue(document.recipients.map(serialiseRecipient)),
  signatures: serialiseSignatures(document.signatures),
  sourceDocumentId: toStringValue(document.sourceDocumentId),
  templateId: toStringValue(document.templateId),
  updatedAt: toTimestampValue(new Date(document.updatedAt)),
  values: toMapValue(
    Object.fromEntries(
      Object.entries(document.values).map(([key, value]) => [
        key,
        toStringValue(value),
      ]),
    ),
  ),
  ...(Object.keys(document.views ?? {}).length
    ? { views: serialiseViews(document.views ?? {}) }
    : {}),
  ...(templateSnapshot ? { templateSnapshot } : {}),
});

/**
 * Deserialises a `sharedDocuments/{id}` document. A recipient's status comes
 * from `resolveRecipientStatus`: a signature means `signed` and a view means
 * `viewed` whatever the stored status says, because recipients cannot write
 * `recipients`. Only `revoked` is read from the stored value.
 *
 * `templateSnapshot` is left to the caller (it shares its parser with
 * `UserDocument`); only the sharing-specific fields are handled here.
 */
export const parseSharedDocument = (
  document: FirestoreDocument,
  knownId?: string,
): Omit<SharedDocument, "templateSnapshot"> => {
  const fields = document.fields;
  const signatures = Object.fromEntries(
    Object.entries(readMap(fields?.signatures)).map(([uid, value]) => [
      uid,
      parseSignature(value),
    ]),
  );

  const views = parseViews(fields?.views);
  const branding = parseDocumentBranding(fields?.branding);

  return {
    ...(branding ? { branding } : {}),
    ...parseShowLogo(fields?.showLogo),
    createdAt: toMillis(fields?.createdAt),
    id: knownId ?? getDocumentId(document),
    locked: readBoolean(fields?.locked) ?? false,
    name: readString(fields?.name) ?? "",
    ownerEmail: readString(fields?.ownerEmail) ?? "",
    ownerId: readString(fields?.ownerId) ?? "",
    ownerName: readString(fields?.ownerName) ?? "",
    recipients: readArray(fields?.recipients)
      .map(parseRecipient)
      .map((recipient) => ({
        ...recipient,
        ...resolveRecipientStatus(recipient, { signatures, views }),
      })),
    recipientUids: readArray(fields?.recipientUids).flatMap((value) => {
      const uid = readString(value);
      return uid ? [uid] : [];
    }),
    signatures,
    sourceDocumentId: readString(fields?.sourceDocumentId) ?? "",
    templateId: readString(fields?.templateId) ?? "",
    updatedAt: toMillis(fields?.updatedAt),
    values: Object.fromEntries(
      Object.entries(readMap(fields?.values)).map(([key, value]) => [
        key,
        readString(value) ?? "",
      ]),
    ),
    views,
  };
};

/**
 * Serialises a ledger entry for a write to `shareLedgerEntryPath`. The `email`
 * field repeats the document ID because the security rules require them to match.
 */
export const toShareLedgerFields = (
  entry: ShareLedgerEntry,
): FirestoreFields => ({
  email: toStringValue(normaliseEmail(entry.email)),
  firstSharedAt: toTimestampValue(new Date(entry.firstSharedAt)),
  lastSharedAt: toTimestampValue(new Date(entry.lastSharedAt)),
});

/**
 * Everyone the signed-in user has ever shared a document with, most recently
 * shared first. Backs the share dialog's suggestions.
 *
 * @throws When the Firestore request fails.
 */
export const listShareRecipients = async (
  session: AuthSession,
): Promise<ShareLedgerEntry[]> => {
  const entries = await listFirestoreCollection(
    shareLedgerPath(session.user.uid),
    session.idToken,
  );

  return entries
    .map((entry) => ({
      email: normaliseEmail(getDocumentId(entry)),
      firstSharedAt: toMillis(entry.fields?.firstSharedAt),
      lastSharedAt: toMillis(entry.fields?.lastSharedAt),
    }))
    .sort((a, b) => b.lastSharedAt - a.lastSharedAt);
};

/**
 * ID of the shared document made from one of an owner's documents. Deterministic,
 * so sharing the same document again finds the existing share instead of
 * creating a second one.
 */
export const sharedDocumentIdFor = (
  ownerUid: string,
  sourceDocumentId: string,
) => `${ownerUid}_${sourceDocumentId}`;

/** Parses a `sharedDocuments/{id}` document including its template snapshot. */
export const readSharedDocument = (
  document: FirestoreDocument,
  knownId?: string,
): SharedDocument => ({
  ...parseSharedDocument(document, knownId),
  templateSnapshot: parseTemplateSnapshot(document),
});

/** The outcome of `shareDocument`. */
export type ShareDocumentResult = {
  /**
   * `true` when this share gives the recipient access they did not have: the
   * first share of the document, a new recipient after a revoke, or a revoked
   * recipient shared with again. `false` when refreshing a live share.
   */
  created: boolean;
  /** Title of the shared copy, for the notification email. */
  documentName: string;
  /** The document's own `title` value, when it has one. The bell prefers it to `documentName`. */
  documentTitle?: string;
  recipient: ShareRecipient;
  /** Epoch milliseconds of this share; unique per explicit share or re-share. */
  sharedAt: number;
  sharedDocumentId: string;
  /**
   * Whether the recipient can sign the copy (its layout has a recipient
   * signature). `false` means a view-only share.
   */
  signable: boolean;
};

/**
 * Shares one of the signed-in user's documents with `rawEmail`.
 *
 * Any document can be shared. One whose layout has a recipient signature is
 * shared for signing; any other is shared view-only (see `isSignableDocument`).
 *
 * Copies the document (name, values, template snapshot) into `sharedDocuments`
 * and records the address in the owner's ledger, in one atomic commit. Sharing
 * again with the same address is idempotent and refreshes the copy while the
 * document is unlocked. A document has one active recipient at a time: another
 * address is refused until the current recipient has been revoked, and a revoked
 * recipient shared with again is reactivated (their send history is kept, so
 * the email cooldown still applies).
 *
 * The recipient's account is not looked up: the server cannot read another
 * user's profile, and the rules recognise a recipient by verified address.
 *
 * @param session - Active session of the owner.
 * @param sourceDocumentId - ID of the owner's document to share.
 * @param rawEmail - Recipient address, in any casing.
 * @param senderSignature - The owner's typed signature. Required when the
 *   layout has both a sender and a recipient signature field (see
 *   `requiresSenderSignature`), unless the copy already carries one, which a
 *   resend keeps untouched. A given value is stored under the owner's uid in
 *   `signatures` with a new `signedAt`; for any other layout it is ignored.
 * @throws `ApiError` 404 for an unknown document, 400 when the sender
 *   signature is required and missing; the sharing errors in
 *   `shareApiError` for self-share, locked, second recipient and plan limit.
 */
export const shareDocument = async (
  session: AuthSession,
  sourceDocumentId: string,
  rawEmail: string,
  senderSignature?: string,
): Promise<ShareDocumentResult> => {
  const { uid } = session.user;
  const email = normaliseEmail(rawEmail);

  const source = await getDocument(session, sourceDocumentId);
  if (!source) {
    throw new ApiError(404, "Document not found.");
  }

  // Only a layout that asks for one takes a sender signature; for any other
  // the value is ignored rather than stored.
  const needsSignature = requiresSenderSignature(source.templateSnapshot);
  const signatureValue = needsSignature ? senderSignature?.trim() : undefined;

  const sharedDocumentId = sharedDocumentIdFor(uid, sourceDocumentId);
  const [existing, ledger] = await Promise.all([
    getSharedDocument(session, sharedDocumentId),
    listFirestoreCollection(shareLedgerPath(uid), session.idToken),
  ]);

  if (existing?.locked) {
    throw shareApiError("DOCUMENT_LOCKED");
  }

  // A share that already carries the owner's signature (a resend) keeps it,
  // including its `signedAt`; only a newly typed value replaces it.
  if (
    needsSignature &&
    !signatureValue &&
    !senderSignatureOf(existing ?? undefined)
  ) {
    throw new ApiError(400, "Sign the document before sharing it.");
  }

  const current = existing ? activeRecipient(existing) : undefined;
  if (current && current.email !== email) {
    throw shareApiError("SHARE_ALREADY_WITH_ANOTHER");
  }

  const ledgerEmails = ledger.map((entry) =>
    normaliseEmail(getDocumentId(entry)),
  );
  const decision = canShareWith({
    email,
    ownerEmail: session.user.email,
    ownerRole: session.user.role,
    sharedWith: ledgerEmails,
  });
  if (!decision.allowed) {
    throw shareApiError(decision.reason);
  }

  const now = Date.now();
  const previous = existing?.recipients.find(
    (candidate) => candidate.email === email,
  );
  // A re-share starts a new invitation, so the earlier view must not count for it.
  const regainsAccess = previous?.status === "revoked";
  const recipient: ShareRecipient =
    previous && !regainsAccess
      ? previous
      : {
          email,
          emailedAt: previous?.emailedAt,
          invitedAt: now,
          status: "pending",
        };
  const recipients = previous
    ? (existing?.recipients ?? []).map((candidate) =>
        candidate.email === email ? recipient : candidate,
      )
    : [...(existing?.recipients ?? []), recipient];
  const ledgerEntry = ledger.find(
    (entry) => normaliseEmail(getDocumentId(entry)) === email,
  );

  const committed = await commitFirestoreWrites(
    [
      {
        fields: toSharedDocumentFields(
          {
            // The source's frozen logo; documents never change theirs, so a
            // re-share writes the same one.
            branding: source.branding,
            showLogo: source.showLogo,
            createdAt: existing?.createdAt ?? now,
            locked: false,
            name: source.name,
            ownerEmail: session.user.email,
            ownerId: uid,
            ownerName: session.user.displayName,
            recipientUids: regainsAccess ? [] : existing?.recipientUids,
            recipients,
            // Recorded in the same write as the copy, so a shared copy never
            // exists without the owner's signature. A re-share before the
            // recipient signs replaces it, with a new `signedAt`.
            signatures: {
              ...existing?.signatures,
              ...(signatureValue
                ? {
                    [uid]: {
                      email: normaliseEmail(session.user.email),
                      signedAt: now,
                      type: "typed" as const,
                      value: signatureValue,
                    },
                  }
                : {}),
            },
            sourceDocumentId,
            templateId: source.templateId,
            updatedAt: now,
            // Only the recipient signs that field, so whatever the owner typed there never travels.
            values: Object.fromEntries(
              Object.entries(source.values).filter(
                ([key]) => key !== RECIPIENT_SIGNATURE_KEY,
              ),
            ),
            views: regainsAccess
              ? Object.fromEntries(
                  Object.entries(existing?.views ?? {}).filter(
                    ([viewerUid, view]) =>
                      view.email !== email && viewerUid !== previous?.uid,
                  ),
                )
              : existing?.views,
          },
          source.templateSnapshot
            ? toTemplateSnapshotValue(source.templateSnapshot)
            : undefined,
        ),
        mustExist: existing !== null,
        path: sharedDocumentPath(sharedDocumentId),
      },
      {
        fields: toShareLedgerFields({
          email,
          firstSharedAt: ledgerEntry
            ? toMillis(ledgerEntry.fields?.firstSharedAt)
            : now,
          lastSharedAt: now,
        }),
        mustExist: ledgerEntry !== undefined,
        path: shareLedgerEntryPath(uid, email),
      },
    ],
    session.idToken,
  );

  if (!committed) {
    throw new ApiError(
      409,
      "This document was just shared by another request. Please try again.",
    );
  }

  return {
    created: existing === null || !previous || regainsAccess,
    documentName: source.name,
    documentTitle: source.values.title,
    recipient,
    sharedAt: now,
    sharedDocumentId,
    signable: isSignableDocument(source.templateSnapshot),
  };
};

/**
 * Fetches one shared document the signed-in user owns or has received.
 *
 * @returns The document, or `null` when it does not exist or the user may not
 *   see it. The rules refuse a read of an absent or foreign document, so a
 *   refusal is reported as `null` — the caller cannot tell the two apart, by design.
 * @throws When the Firestore request fails for any other reason.
 */
export const getSharedDocument = async (
  session: AuthSession,
  id: string,
): Promise<SharedDocument | null> => {
  try {
    const document = await getFirestoreDocument(
      sharedDocumentPath(id),
      session.idToken,
    );
    return document ? readSharedDocument(document, id) : null;
  } catch (error) {
    if (error instanceof FirestorePermissionDeniedError) return null;
    throw error;
  }
};

/**
 * Lists the documents shared with the signed-in user, newest first.
 *
 * Runs two queries and merges them: one on the verified address in the token, and
 * one on the user's uid, which is how an account that accepted an invite link is
 * found before its address is verified. Each is refused by the rules when it does
 * not apply, and a refusal is read as "nothing here" rather than an error.
 *
 * @throws When a Firestore query fails for any other reason.
 */
export const listSharedWithMe = async (
  session: AuthSession,
): Promise<SharedDocument[]> => {
  const byEmail = runFirestoreQuery(
    sharedDocumentsPath,
    {
      field: "recipientEmails",
      op: "ARRAY_CONTAINS",
      value: toStringValue(normaliseEmail(session.user.email)),
    },
    session.idToken,
  ).catch((error: unknown) => {
    // The rules only honour a verified address, so for anyone else this query
    // is refused by design. A refusal for a verified account is a real failure.
    if (
      error instanceof FirestorePermissionDeniedError &&
      session.user.emailVerified !== true
    ) {
      return [];
    }
    throw error;
  });

  const byUid = runFirestoreQuery(
    sharedDocumentsPath,
    {
      field: "recipientUids",
      op: "ARRAY_CONTAINS",
      value: toStringValue(session.user.uid),
    },
    session.idToken,
  );

  const documents = new Map(
    (await Promise.all([byEmail, byUid]))
      .flat()
      .map((document) => [getDocumentId(document), document]),
  );

  return [...documents.values()]
    .map((document) => readSharedDocument(document))
    .sort((a, b) => b.updatedAt - a.updatedAt);
};

/**
 * Lists the documents the signed-in user has shared with others, newest first.
 * Backs the "View shared copy" row action.
 *
 * @throws When the Firestore query fails.
 */
export const listSharedByMe = async (
  session: AuthSession,
): Promise<SharedDocument[]> => {
  const documents = await runFirestoreQuery(
    sharedDocumentsPath,
    {
      field: "ownerId",
      op: "EQUAL",
      value: toStringValue(session.user.uid),
    },
    session.idToken,
  );

  return documents
    .map((document) => readSharedDocument(document))
    .sort((a, b) => b.updatedAt - a.updatedAt);
};

/**
 * Signs a document shared with the signed-in user and locks it, in one write.
 * Only a recipient can sign (not the owner), and only while the document is
 * unlocked, and only when its layout has a recipient signature: a view-only
 * share cannot be signed. With one recipient per document, their signature
 * completes it.
 *
 * The rules re-check every condition on the write itself, so a request that
 * races a lock or a second signature is refused there too.
 *
 * @param session - Active session of the recipient.
 * @param id - ID of the shared document.
 * @param value - The typed signature, already validated.
 * @returns The signed, locked document.
 * @throws `NOT_A_RECIPIENT` (404) when the document is unknown or not shared
 *   with the caller; `DOCUMENT_LOCKED` (409) when it is already signed;
 *   `SHARE_NOT_SIGNABLE` (400) when it is a view-only share.
 */
export const signSharedDocument = async (
  session: AuthSession,
  id: string,
  value: string,
): Promise<SharedDocument> => {
  const { uid } = session.user;
  const email = normaliseEmail(session.user.email);

  const document = await getSharedDocument(session, id);
  const isRecipient = document?.recipients.some(
    (recipient) =>
      recipient.status !== "revoked" &&
      (recipient.uid === uid || recipient.email === email),
  );
  if (!document || !isRecipient) {
    throw shareApiError("NOT_A_RECIPIENT");
  }
  if (document.locked) {
    throw shareApiError("DOCUMENT_LOCKED");
  }
  if (!isSignableDocument(document.templateSnapshot)) {
    throw shareApiError("SHARE_NOT_SIGNABLE");
  }

  const now = Date.now();
  const signatures: Record<string, ShareSignature> = {
    ...document.signatures,
    [uid]: { email, signedAt: now, type: "typed", value },
  };

  try {
    const written = await patchFirestoreDocument(
      sharedDocumentPath(id),
      {
        locked: toBooleanValue(true),
        signatures: serialiseSignatures(signatures),
        updatedAt: toTimestampValue(new Date(now)),
      },
      session.idToken,
      ["locked", "signatures", "updatedAt"],
    );
    return readSharedDocument(written, id);
  } catch (error) {
    if (error instanceof FirestorePermissionDeniedError) {
      throw shareApiError("DOCUMENT_LOCKED");
    }
    throw error;
  }
};

/**
 * Records that a share email went to the recipient of `id`, keeping only the
 * sends from the last 24 hours. Writes just the `recipients` field, so a
 * concurrent edit to anything else is not overwritten.
 *
 * @param session - Active session of the owner.
 * @param id - ID of the shared document.
 * @param email - The recipient that was emailed.
 * @param emailedAt - Epoch milliseconds of the send.
 * @param windowMs - How far back sends are kept.
 * @returns `false` when the share no longer exists, is locked, or has no such recipient.
 * @throws When the Firestore request fails for a reason other than a refused write.
 */
export const recordShareEmail = async (
  session: AuthSession,
  id: string,
  email: string,
  emailedAt: number,
  windowMs: number,
): Promise<boolean> => {
  const document = await getSharedDocument(session, id);
  const target = normaliseEmail(email);
  if (!document || document.locked) {
    return false;
  }
  if (!document.recipients.some((recipient) => recipient.email === target)) {
    return false;
  }

  const recipients = document.recipients.map((recipient) =>
    recipient.email === target
      ? {
          ...recipient,
          emailedAt: [
            ...(recipient.emailedAt ?? []).filter(
              (at) => at > emailedAt - windowMs,
            ),
            emailedAt,
          ],
        }
      : recipient,
  );

  try {
    await patchFirestoreDocument(
      sharedDocumentPath(id),
      { recipients: toArrayValue(recipients.map(serialiseRecipient)) },
      session.idToken,
      ["recipients"],
    );
    return true;
  } catch (error) {
    if (error instanceof FirestorePermissionDeniedError) {
      return false;
    }
    throw error;
  }
};

/**
 * Revokes the active recipient's access to a shared document. The recipient
 * stays in `recipients` as `revoked` (with `revokedAt`) for the audit trail, and
 * is dropped from `recipientEmails` and `recipientUids`, so the rules stop
 * letting them read it at once. The copy itself is kept, and the owner can share
 * it again later. Only the fields that change are written.
 *
 * @param session - Active session of the owner.
 * @param id - ID of the shared document.
 * @returns The updated document.
 * @throws `ApiError` 404 when the document is unknown or not the caller's;
 *   `DOCUMENT_LOCKED` (409) once it is signed; 409 when nobody has access.
 */
export const revokeSharedDocument = async (
  session: AuthSession,
  id: string,
): Promise<SharedDocument> => {
  const document = await getSharedDocument(session, id);
  if (!document || document.ownerId !== session.user.uid) {
    throw new ApiError(404, "Document not found.");
  }
  if (document.locked) {
    throw shareApiError("DOCUMENT_LOCKED");
  }

  const target = activeRecipient(document);
  if (!target) {
    throw new ApiError(409, "This document is not shared with anyone.");
  }

  const now = Date.now();
  const recipients = document.recipients.map((recipient) =>
    recipient === target
      ? { ...recipient, revokedAt: now, status: "revoked" as const }
      : recipient,
  );
  const fields = toSharedDocumentFields({
    ...document,
    recipientUids: [],
    recipients,
    updatedAt: now,
  });

  try {
    const written = await patchFirestoreDocument(
      sharedDocumentPath(id),
      {
        recipientEmails: fields.recipientEmails,
        recipientUids: fields.recipientUids,
        recipients: fields.recipients,
        updatedAt: fields.updatedAt,
      },
      session.idToken,
      ["recipientEmails", "recipientUids", "recipients", "updatedAt"],
    );
    return readSharedDocument(written, id);
  } catch (error) {
    if (error instanceof FirestorePermissionDeniedError) {
      throw shareApiError("DOCUMENT_LOCKED");
    }
    throw error;
  }
};

/**
 * Records the signed-in recipient's first view of a shared document, so the
 * owner can see it was opened. Does nothing for the owner, for someone who is
 * not a recipient, for a document that is already locked, or when this account
 * has already viewed it.
 *
 * It writes only the caller's own `views` entry, and leaves `updatedAt` alone,
 * so opening a document never looks like an edit.
 *
 * @param session - Active session of the viewer.
 * @param document - The shared document they just opened.
 * @returns `true` when a view was recorded.
 * @throws When the Firestore request fails for a reason other than a refused write.
 */
export const recordSharedDocumentView = async (
  session: AuthSession,
  document: SharedDocument,
): Promise<boolean> => {
  const { uid } = session.user;
  const email = normaliseEmail(session.user.email);

  const isRecipient = document.recipients.some(
    (recipient) =>
      recipient.status !== "revoked" &&
      (recipient.uid === uid || recipient.email === email),
  );
  if (!isRecipient || document.locked || document.views?.[uid]) {
    return false;
  }

  const views = { ...document.views, [uid]: { email, viewedAt: Date.now() } };

  try {
    await patchFirestoreDocument(
      sharedDocumentPath(document.id),
      { views: serialiseViews(views) },
      session.idToken,
      ["views"],
    );
    return true;
  } catch (error) {
    if (error instanceof FirestorePermissionDeniedError) {
      return false;
    }
    throw error;
  }
};
