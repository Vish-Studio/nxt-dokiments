/**
 * Master switch for company logos. Off unless `NEXT_PUBLIC_BRANDING_ENABLED`
 * is exactly `"true"`.
 *
 * While it is off, the logo API answers `404` and new documents get no logo.
 * Documents already created with a logo keep it, and the route that serves
 * logo files never reads this flag, so switching it off never changes a
 * finished document.
 *
 * Inlined into the client bundle at build time, so flipping it needs a
 * rebuild and redeploy. Server routes and client components read the same
 * constant, so they cannot disagree.
 */
export const brandingEnabled =
  process.env.NEXT_PUBLIC_BRANDING_ENABLED === "true";
