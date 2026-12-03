import { after } from "next/server";

import { z } from "zod";

import { parseBody } from "@/lib/api/validate";
import { withSession } from "@/lib/api/with-session";
import { shareDocument } from "@/lib/firebase/server-shared-documents";
import { refreshInviteSnapshots } from "@/lib/firebase/server-shared-invites";
import { shareEmailSchema } from "@/lib/sharing/email-schema";
import { notifyDocumentShared } from "@/lib/sharing/notify-document-shared";
import { pushDocumentShared } from "@/lib/sharing/push-document-shared";
import { assertDocumentSharingEnabled } from "@/lib/sharing/server-guard";

type Context = { params: Promise<{ id: string }> };

const ShareDocumentSchema = z.object({
  email: shareEmailSchema,
  /** The owner's typed signature; required for layouts with a sender signature field. */
  senderSignature: z.string().trim().max(200).optional(),
});

/**
 * `POST /api/documents/:id/share`
 *
 * Shares one of the caller's documents with `email`: for signature when its
 * layout has a recipient signature, view-only otherwise. When the layout has a
 * sender signature field, the body must carry the owner's typed
 * `senderSignature`; it is stored under the owner's uid in the copy's
 * `signatures`, in the same write, and a re-share replaces it with a new
 * `signedAt` until the recipient signs. Idempotent:
 * sharing again with the same address updates the shared copy (while it is
 * unlocked) instead of creating a second one. A document has one recipient for
 * now. Answers `404` while the `documentSharing` flag is off.
 *
 * After the response is sent, the preview of any earlier invite link is brought
 * up to date, and the recipient is emailed a new invite link ("shared" the first
 * time, "updated" on a repeat) unless the cooldown or the sender's daily cap applies.
 * The email never changes the response, even when it fails. A push notification
 * is sent to the recipient too when they already have an account with that
 * verified address; like the email, it never changes the response.
 *
 * @returns `{ sharedDocumentId, recipient: { email, status } }` with status `201`
 *   on the first share and `200` on a repeat.
 * @returns `{ error: string }` with status `400` for a malformed body, a missing
 *   required sender signature, or when sharing with yourself.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `403` when the plan's recipient limit is reached.
 * @returns `{ error: string }` with status `404` when the document is not found
 *   (or not owned), or sharing is off.
 * @returns `{ error: string }` with status `409` when the document is signed and
 *   locked, or is already shared with someone else.
 */
export const POST = withSession<Context>(async (request, context, session) => {
  assertDocumentSharingEnabled();

  const { id } = await context.params;
  const { email, senderSignature } = await parseBody(
    request,
    ShareDocumentSchema,
  );
  const {
    created,
    documentName,
    documentTitle,
    recipient,
    sharedAt,
    sharedDocumentId,
    signable,
  } = await shareDocument(session, id, email, senderSignature);

  after(async () => {
    // Older links keep working until a new email replaces them, so their
    // preview must follow the shared copy in the meantime.
    await refreshInviteSnapshots(session, sharedDocumentId).catch(
      (error: unknown) => {
        console.error(
          `[share] invite preview not refreshed: ${error instanceof Error ? error.message : "unknown error"}`,
        );
      },
    );

    await notifyDocumentShared(session, {
      created,
      documentName,
      recipientEmail: recipient.email,
      sharedAt,
      sharedDocumentId,
      signable,
    });
  });

  after(() =>
    pushDocumentShared(session, {
      created,
      documentName,
      documentTitle,
      recipientEmail: recipient.email,
      sharedDocumentId,
    }),
  );

  return Response.json(
    {
      recipient: { email: recipient.email, status: recipient.status },
      sharedDocumentId,
    },
    { status: created ? 201 : 200 },
  );
});
