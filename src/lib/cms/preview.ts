/**
 * The visual editor's preview routes (`/cms-preview/**`) read the live Tina
 * content, so they only exist where editing does: in development, or on a
 * deployment with a Tina Cloud client id. Everywhere else they answer 404 and
 * the site serves the committed `content/**` files.
 */
export const cmsPreviewEnabled =
  process.env.NODE_ENV !== "production" ||
  Boolean(process.env.NEXT_PUBLIC_TINA_CLIENT_ID);
