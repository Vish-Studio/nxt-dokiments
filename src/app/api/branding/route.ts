import { withSession } from "@/lib/api/with-session";
import { assertBrandingEnabled } from "@/lib/branding/server-guard";
import { getBranding } from "@/lib/firebase/server-branding";

/**
 * `GET /api/branding`
 *
 * The signed-in user's logo settings: the logo new documents get, and the
 * facts Settings shows about its file. An account that has never added a
 * logo gets a branding with no `logo`.
 *
 * @returns `{ branding: AccountBranding }` with status `200`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` while branding is switched off.
 */
export const GET = withSession(async (_request, _context, session) => {
  assertBrandingEnabled();

  return Response.json({ branding: await getBranding(session) });
});
