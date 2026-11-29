import "server-only";

import { findVerifiedUidByEmail } from "@/lib/firebase/server-admin-accounts";
import { getAdminAccessToken } from "@/lib/firebase/server-admin";
import {
  SHARED_TAB_HREF,
  sharedDocumentNotificationText,
} from "@/lib/notifications/shared-document-notifications";
import { canSendPushToUid, sendPushToUid } from "@/lib/push/send-push";
import type { AuthSession } from "@/types/auth";

/** What happened, mostly for tests and logs. Callers don't need to act on it. */
export type PushDocumentSharedResult =
  | { pushed: true; sent: number }
  | {
      pushed: false;
      reason: "disabled" | "not-new" | "no-account" | "error";
    };

export type PushDocumentSharedInput = {
  /** `true` when this share gives the recipient access they did not have. */
  created: boolean;
  /** Title of the shared copy. */
  documentName: string;
  /** The document's own title value, when it has one. */
  documentTitle?: string;
  /** Address the document was shared with. */
  recipientEmail: string;
  sharedDocumentId: string;
};

/**
 * Pushes "<sender> shared a document" to the recipient's devices, when they
 * already have an account. Meant to run inside `after()` from the share route, so
 * sharing never waits on it and never fails because of it.
 *
 * It mirrors the bell: one notification per new share, with the bell's wording
 * and destination. A refresh of a live share (`created: false`) is skipped, as
 * the bell would not announce it again, and the `tag` makes a repeat replace
 * rather than stack. It is independent of the email, so the email's cooldown and
 * daily cap do not hold a push back.
 *
 * The recipient is only known by email, so they are looked up with admin access
 * and notified **only if Firebase reports the address as verified**, as
 * `firestore.rules` requires before it grants a recipient access. Someone who
 * registered the address without verifying it gets nothing. A recipient with no
 * account yet has no device to push to; they get the email and the bell once
 * they sign up. It never throws.
 *
 * @example
 * after(() => pushDocumentShared(session, { created, documentName, documentTitle, recipientEmail, sharedDocumentId }));
 */
export const pushDocumentShared = async (
  session: AuthSession,
  input: PushDocumentSharedInput,
): Promise<PushDocumentSharedResult> => {
  try {
    if (!canSendPushToUid()) {
      console.info(
        "[share-push] skipped: disabled (push flag, VAPID keys or FIREBASE_SERVICE_ACCOUNT missing)",
      );
      return { pushed: false, reason: "disabled" };
    }
    if (!input.created) return { pushed: false, reason: "not-new" };

    const uid = await findVerifiedUidByEmail(
      input.recipientEmail,
      await getAdminAccessToken(),
    );
    if (!uid) {
      console.info(
        "[share-push] skipped: recipient has no account with a verified email",
      );
      return { pushed: false, reason: "no-account" };
    }

    const result = await sendPushToUid(uid, {
      ...sharedDocumentNotificationText({
        name: input.documentName,
        ownerEmail: session.user.email,
        ownerName: session.user.displayName,
        title: input.documentTitle,
      }),
      tag: `document-shared:${input.sharedDocumentId}`,
      url: SHARED_TAB_HREF,
    });

    if (result.ok && result.sent === 0) {
      console.info("[share-push] recipient has no subscribed device");
    }

    return result.ok
      ? { pushed: true, sent: result.sent }
      : { pushed: false, reason: result.reason };
  } catch (error) {
    console.error(
      `[share-push] failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return { pushed: false, reason: "error" };
  }
};
