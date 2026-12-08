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

/** Addresses sent in one `accounts:lookup`, the most the Admin SDK allows for one call. */
export const ACCOUNT_LOOKUP_BATCH_SIZE = 100;

/** The most distinct addresses {@link findEmailsWithAccount} will check before it gives up. */
export const MAX_ACCOUNT_LOOKUP_EMAILS = 3000;

/** How many lookups run at once. */
const ACCOUNT_LOOKUP_CONCURRENCY = 5;

/**
 * Finds which of the given addresses belong to a Firebase Auth account.
 *
 * Firebase Auth matches addresses without regard to case, unlike a Firestore
 * query on the profile, which would miss an account saved as `Maya@x.com` when
 * the address is `maya@x.com`. Addresses are normalised and de-duplicated, sent
 * in batches of {@link ACCOUNT_LOOKUP_BATCH_SIZE}, and only addresses the caller
 * already supplied come back: no account, UID or other address is returned.
 *
 * Never throws. An answer that cannot be trusted is `null`, never a partial
 * one: a failed or refused batch, or more than
 * {@link MAX_ACCOUNT_LOOKUP_EMAILS} distinct addresses.
 *
 * @param emails - Addresses to check, in any case. Blank entries are ignored.
 * @param adminToken - Bearer token from `getAdminAccessToken`.
 * @returns The normalised addresses that have an account, or `null`.
 */
export const findEmailsWithAccount = async (
  emails: readonly string[],
  adminToken: string,
): Promise<Set<string> | null> => {
  const wanted = [...new Set(emails.map(normaliseEmail).filter(Boolean))];

  if (wanted.length > MAX_ACCOUNT_LOOKUP_EMAILS) return null;

  const batches: string[][] = [];
  for (
    let index = 0;
    index < wanted.length;
    index += ACCOUNT_LOOKUP_BATCH_SIZE
  ) {
    batches.push(wanted.slice(index, index + ACCOUNT_LOOKUP_BATCH_SIZE));
  }

  const found = new Set<string>();

  try {
    for (
      let index = 0;
      index < batches.length;
      index += ACCOUNT_LOOKUP_CONCURRENCY
    ) {
      const group = batches.slice(index, index + ACCOUNT_LOOKUP_CONCURRENCY);
      const replies = await Promise.all(
        group.map(async (batch) => {
          const response = await fetchUpstream(
            `${resolveFirebaseEndpoints().identity}/projects/${serverFirebaseConfig.projectId}/accounts:lookup`,
            {
              body: JSON.stringify({ email: batch }),
              headers: {
                Authorization: `Bearer ${adminToken}`,
                "Content-Type": "application/json",
              },
              method: "POST",
            },
          );

          if (!response.ok) throw new Error("Account lookup refused.");

          return (await response.json()) as { users?: { email?: string }[] };
        }),
      );

      for (const reply of replies) {
        for (const user of reply.users ?? []) {
          if (user.email) found.add(normaliseEmail(user.email));
        }
      }
    }
  } catch {
    return null;
  }

  return new Set(wanted.filter((email) => found.has(email)));
};
