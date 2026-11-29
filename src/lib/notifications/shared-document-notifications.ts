import { normaliseEmail } from "@/lib/sharing/email";
import type { SharedDocument } from "@/types/sharing";
import type { ServerNotification } from "@/lib/notifications/server-sources";

/** Where a shared-document notification sends the recipient. */
export const SHARED_TAB_HREF = "/my-documents?tab=shared";

/**
 * The wording of a "document shared" notification. One function for the bell and
 * for push, so the two cannot drift apart.
 *
 * @param ownerName - Sender's display name; falls back to `ownerEmail` when blank.
 * @param name - The shared copy's name, used when the document has no title.
 * @param title - The document's own title value, when it has one.
 */
export const sharedDocumentNotificationText = ({
  name,
  ownerEmail,
  ownerName,
  title,
}: {
  name: string;
  ownerEmail: string;
  ownerName: string;
  title?: string;
}) => ({
  body: title?.trim() || name,
  title: `${ownerName.trim() || ownerEmail} shared a document`,
});

/**
 * One notification per document shared with `email`.
 *
 * `createdAt` is the recipient's own `invitedAt`, which a re-share keeps, so
 * refreshing a share never notifies again. Shares the user has been removed from
 * (revoked) and shares that do not list them are skipped.
 */
export const sharedDocumentNotifications = (
  documents: SharedDocument[],
  email: string,
): ServerNotification[] => {
  const address = normaliseEmail(email);

  return documents.flatMap((document) => {
    const recipient = document.recipients.find(
      (candidate) => candidate.email === address,
    );

    if (!recipient || recipient.status === "revoked") {
      return [];
    }

    return [
      {
        action: { href: SHARED_TAB_HREF, label: "View shared documents" },
        ...sharedDocumentNotificationText({
          name: document.name,
          ownerEmail: document.ownerEmail,
          ownerName: document.ownerName,
          title: document.values.title,
        }),
        createdAt: recipient.invitedAt,
        id: `document-shared:${document.id}`,
        kind: "document-shared",
      },
    ];
  });
};
