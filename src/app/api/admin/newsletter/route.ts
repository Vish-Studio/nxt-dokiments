import { withSuperadmin } from "@/lib/api/with-superadmin";
import { getNewsletterSummary } from "@/lib/firebase/server-admin-portal";

/**
 * `GET /api/admin/newsletter`
 *
 * Every newsletter subscriber, newest first, and which of them also have an
 * account. Needs the superadmin `read` rule on `newsletter/{id}` to be deployed;
 * before that Firestore refuses and this answers `500`.
 *
 * The account check is made on the server against Firebase Auth, which ignores
 * the case of an address, so the reply names subscribers (by the IDs it already
 * lists) and never an account or its email. `withAccount` is `null` when the
 * check cannot be trusted (no admin service account configured, a refused
 * lookup, or too many subscribers to check), and the subscriber list is
 * returned either way.
 *
 * @returns `{ newsletter: { subscribers: NewsletterSubscriber[], withAccount: string[] | null } }`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 */
export const GET = withSuperadmin(async (_request, _context, session) =>
  Response.json({ newsletter: await getNewsletterSummary(session.idToken) }),
);
