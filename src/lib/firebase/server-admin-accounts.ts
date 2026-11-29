import "server-only";

import { resolveFirebaseEndpoints } from "@/lib/firebase/endpoints";
import { serverFirebaseConfig } from "@/lib/firebase/server-config";
import { fetchUpstream } from "@/lib/http/fetch-upstream";
import { normaliseEmail } from "@/lib/sharing/email";

/**
 * Finds the account for an email address, using admin access.
 *
 * Returns the uid **only when Firebase reports the address as verified**. Sign-up
 * does not verify email, so anyone can register an account under an address that
 * was shared a document; trusting an unverified match would send that stranger a
 * preview of the document. This is the same rule `firestore.rules` applies to
 * `recipientEmails`.
 *
 * Never throws: a failed lookup means no push, which must not fail the request.
 *
 * @param email - Address to look up. Normalised before the lookup.
 * @param adminToken - Bearer token from `getAdminAccessToken`.
 * @returns The uid of the account with that verified address, or `null` when
 *   there is none, it is unverified, or the lookup failed.
 */
export const findVerifiedUidByEmail = async (
  email: string,
  adminToken: string,
): Promise<string | null> => {
  try {
    const response = await fetchUpstream(
      `${resolveFirebaseEndpoints().identity}/projects/${serverFirebaseConfig.projectId}/accounts:lookup`,
      {
        body: JSON.stringify({ email: [normaliseEmail(email)] }),
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      },
    );

    if (!response.ok) return null;

    const body = (await response.json().catch(() => null)) as {
      users?: { emailVerified?: boolean; localId?: string }[];
    } | null;
    const user = body?.users?.[0];

    return user?.emailVerified === true && user.localId ? user.localId : null;
  } catch {
    return null;
  }
};
