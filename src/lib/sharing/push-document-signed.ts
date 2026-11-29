import "server-only";

import {
  signedDocumentHref,
  signedDocumentNotificationText,
} from "@/lib/notifications/signed-document-notifications";
import { sendPushToUid } from "@/lib/push/send-push";
import type { AuthSession } from "@/types/auth";
import type { SharedDocument } from "@/types/sharing";

/** What happened, mostly for tests and logs. Callers don't need to act on it. */
export type PushDocumentSignedResult =
  | { pushed: true; sent: number }
  | { pushed: false; reason: "no-signature" | "disabled" | "error" };

/**
 * Pushes "<signer> signed a document" to the **owner's** devices. Meant to run
 * inside `after()` from the sign route, so signing never waits on it and never
 * fails because of it.
 *
 * The request runs as the signer, who cannot read the owner's subscriptions, so
 * this goes through {@link sendPushToUid}. The owner comes from the document, never
 * from the request. It mirrors the bell: the bell's wording and destination, one
 * notification per signature (the `tag` is the bell's own id, so a retried request
 * replaces rather than stacks). It never throws.
 *
 * @param session - Active session of the recipient who signed.
 * @param document - The signed document, as returned by `signSharedDocument`.
 *
 * @example
 * after(() => pushDocumentSigned(session, document));
 */
export const pushDocumentSigned = async (
  session: AuthSession,
  document: SharedDocument,
): Promise<PushDocumentSignedResult> => {
  try {
    const { uid } = session.user;
    const signature = document.signatures[uid];
    if (!signature) return { pushed: false, reason: "no-signature" };

    const result = await sendPushToUid(document.ownerId, {
      ...signedDocumentNotificationText({
        name: document.name,
        signerEmail: signature.email,
        title: document.values.title,
      }),
      tag: `document-signed:${document.id}:${uid}`,
      url: signedDocumentHref(document.id),
    });

    if (!result.ok) {
      console.info(
        `[signed-push] skipped: ${result.reason} (push flag, VAPID keys or FIREBASE_SERVICE_ACCOUNT missing)`,
      );
    } else if (result.sent === 0) {
      console.info("[signed-push] owner has no subscribed device");
    }

    return result.ok
      ? { pushed: true, sent: result.sent }
      : { pushed: false, reason: result.reason };
  } catch (error) {
    console.error(
      `[signed-push] failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return { pushed: false, reason: "error" };
  }
};
