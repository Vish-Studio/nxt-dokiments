import type { DocumentBranding } from "@/types/branding";
import type { TemplateSnapshot } from "@/types/template";

/**
 * Lifecycle of one recipient on a shared document. `signed` is derived from
 * `SharedDocument.signatures` rather than stored by the recipient — see
 * docs/document-sharing.md for why a recipient cannot write their own status.
 */
export const shareRecipientStatuses = [
  "pending",
  "viewed",
  "signed",
  "revoked",
] as const;

export type ShareRecipientStatus = (typeof shareRecipientStatuses)[number];

/** Machine-readable reasons the sharing feature refuses a request. */
export const shareErrorCodes = [
  "SHARE_LIMIT_REACHED",
  "SHARE_SELF_NOT_ALLOWED",
  "DOCUMENT_LOCKED",
  "NOT_A_RECIPIENT",
  "SHARE_ALREADY_WITH_ANOTHER",
  "SHARE_NOT_SIGNABLE",
] as const;

export type ShareErrorCode = (typeof shareErrorCodes)[number];

/** One person a document has been shared with. */
export type ShareRecipient = {
  /** Normalised (trimmed, lower-cased) address — see `normaliseEmail`. */
  email: string;
  /**
   * Epoch milliseconds of each share email sent to this recipient in the last
   * 24 hours, oldest first. Drives the cooldown and the sender's daily cap, and
   * is pruned whenever a send is recorded.
   */
  emailedAt?: number[];
  /** Epoch milliseconds. */
  invitedAt: number;
  status: ShareRecipientStatus;
  /**
   * Epoch milliseconds, set when the owner revokes access. A revoked recipient
   * stays in `recipients` for the audit trail but is dropped from the flat
   * `recipientEmails` and `recipientUids` arrays the rules authorise against, so
   * they lose access immediately. Re-sharing with the same address clears it.
   */
  revokedAt?: number;
  /** Epoch milliseconds, set once the recipient has signed. */
  signedAt?: number;
  /** Known once the recipient has an account that is linked to this share. */
  uid?: string;
};

/** A recipient's signature. Only typed signatures exist for now. */
export type ShareSignature = {
  /** The signer's normalised address, taken from their auth token — lets a signature be matched to a recipient who has no linked uid yet. */
  email: string;
  /** Epoch milliseconds. */
  signedAt: number;
  type: "typed";
  value: string;
};

/** The first time a recipient opened a shared document. */
export type ShareView = {
  /** The viewer's normalised address, taken from their auth token. */
  email: string;
  /** Epoch milliseconds. */
  viewedAt: number;
};

/**
 * A document that has been shared (for signature, or view-only). Lives at `sharedDocuments/{id}`
 * rather than under `users/{uid}` so that both the owner and the recipients can
 * read it; the owner's original in `users/{uid}/documents` is left untouched.
 */
export type SharedDocument = {
  /** The source document's frozen logo, copied with it; see `DocumentBranding`. */
  branding?: DocumentBranding;
  createdAt: number;
  id: string;
  /** Once true nobody — including the owner — can change the document. */
  locked: boolean;
  /** Document title, copied from the source document. */
  name: string;
  ownerEmail: string;
  ownerId: string;
  ownerName: string;
  recipients: ShareRecipient[];
  /**
   * Accounts that can read the document by uid, as stored in `recipientUids`.
   * A recipient who accepted an invite link adds their own uid here, so the
   * list is read back and carried through owner writes rather than rebuilt from
   * `recipients`. Absent on documents parsed before it existed.
   */
  recipientUids?: string[];
  /** Copied from the source document at share time; absent means shown. */
  showLogo?: boolean;
  /** Keyed by the signer's uid. */
  signatures: Record<string, ShareSignature>;
  /** The document the share was made from. */
  sourceDocumentId: string;
  templateId: string;
  updatedAt: number;
  values: Record<string, string>;
  /**
   * Keyed by the viewer's uid. A recipient adds only their own entry, once, when
   * they first open the document; it is how `viewed` is derived, because
   * recipients cannot write `recipients`. Absent on documents shared before it
   * existed.
   */
  views?: Record<string, ShareView>;
  templateSnapshot?: TemplateSnapshot;
};

/**
 * An entry in the owner's sharing ledger (`users/{uid}/shareRecipients/{email}`):
 * everyone this account has ever shared with, one entry per distinct address.
 * This is what a recipient limit counts, and it is never deleted from, so a
 * revoked share does not hand the place back.
 */
export type ShareLedgerEntry = {
  /** Epoch milliseconds. */
  firstSharedAt: number;
  email: string;
  /** Epoch milliseconds. */
  lastSharedAt: number;
};

/**
 * A single-purpose invitation to one shared document, stored at
 * `sharedInvites/{tokenHash}` where the ID is the SHA-256 of the token that was
 * emailed. The raw token is never stored, so a leaked database cannot be used to
 * open anyone's link.
 *
 * It carries a snapshot of what the public preview shows, because the rules do
 * not let an unauthenticated visitor read `sharedDocuments`.
 */
export type SharedInvite = {
  /** The shared copy's logo, kept so the invite mirrors the copy. */
  branding?: DocumentBranding;
  /** Mirrors the shared copy's `showLogo`; absent means shown. */
  showLogo?: boolean;
  /** Epoch milliseconds after which the link no longer works (14 days). */
  expiresAt: number;
  /** Normalised address the invitation was sent to. */
  email: string;
  /** Epoch milliseconds. */
  createdAt: number;
  name: string;
  ownerEmail: string;
  ownerId: string;
  ownerName: string;
  sharedDocumentId: string;
  templateSnapshot?: TemplateSnapshot;
  values: Record<string, string>;
};
