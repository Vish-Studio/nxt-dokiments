import type { ServerNotification } from "@/lib/notifications/server-sources";
import { recipientSignatures } from "@/lib/sharing/signatures";
import type { SharedDocument } from "@/types/sharing";

/** Where a signed-document notification sends the owner: the shared copy. */
export const signedDocumentHref = (documentId: string) =>
  `/my-documents/shared/${documentId}`;

/**
 * The wording of a "document signed" notification, shared by the bell and push so
 * the two cannot drift apart.
 *
 * @param signerEmail - Address of the recipient who signed.
 * @param name - The shared copy's name, used when the document has no title.
 * @param title - The document's own title value, when it has one.
 */
export const signedDocumentNotificationText = ({
  name,
  signerEmail,
  title,
}: {
  name: string;
  signerEmail: string;
  title?: string;
}) => ({
  body: title?.trim() || name,
  title: `${signerEmail} signed a document`,
});

/**
 * One notification per recipient signature on a document the user owns. The
 * owner's own sender signature is not a signing and never notifies.
 *
 * `createdAt` is the signature's own `signedAt`, which never changes once
 * written, so a signature notifies once. Documents owned by someone else are
 * skipped, so a recipient never sees the owner's notification.
 *
 * @param documents - Shared documents, typically the owner's own list.
 * @param ownerId - uid of the signed-in user; only their documents notify.
 */
export const signedDocumentNotifications = (
  documents: SharedDocument[],
  ownerId: string,
): ServerNotification[] =>
  documents
    .filter((document) => document.ownerId === ownerId)
    .flatMap((document) =>
      Object.entries(recipientSignatures(document)).map(
        ([signerUid, signature]) => ({
          action: {
            href: signedDocumentHref(document.id),
            label: "View shared copy",
          },
          ...signedDocumentNotificationText({
            name: document.name,
            signerEmail: signature.email,
            title: document.values.title,
          }),
          createdAt: signature.signedAt,
          id: `document-signed:${document.id}:${signerUid}`,
          kind: "document-signed",
        }),
      ),
    );
