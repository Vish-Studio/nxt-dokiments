/**
 * Master switch for the admin portal. Off unless
 * `NEXT_PUBLIC_ADMIN_PORTAL_ENABLED` is exactly `"true"`, so the portal can
 * ship dark and be switched on per environment.
 *
 * It sits in front of the superadmin checks, never in place of them. While
 * off, the portal behaves as if it did not exist, even for a superadmin:
 * - every `/admin` page answers 404 (`requireSuperadmin`);
 * - every `/api/admin` route answers 404 before reading the session
 *   (`withSuperadmin`);
 * - the scheduled invoice send (`/api/cron/invoices`) answers 404 and sends
 *   nothing;
 * - the app sidebar leaves out the "Admin portal" row;
 * - the proxy stops treating `/admin` as a protected route, so signed-out
 *   visitors get the 404 instead of a sign-in redirect.
 *
 * The customer dashboard does not read it. Like the other `NEXT_PUBLIC_` flags,
 * it is inlined at build time, so flipping it needs a rebuild and redeploy.
 */
export const adminPortalEnabled =
  process.env.NEXT_PUBLIC_ADMIN_PORTAL_ENABLED === "true";
