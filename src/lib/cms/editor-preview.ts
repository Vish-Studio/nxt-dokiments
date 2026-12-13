/**
 * The visual editor at `/cms` opens the public site in its preview frame, but
 * only the `/cms-preview/**` routes are connected to Tina. These helpers say
 * when a public page is inside that frame and which preview route replaces it.
 */

const pagePreviews: Record<string, string> = {
  "/": "home",
  "/features": "features",
  "/for-companies": "for-companies",
  "/for-students": "for-students",
  "/templates": "templates",
};

const legalPreviews = ["/cookies", "/privacy", "/terms"];

/**
 * The preview route for a public marketing page, or `null` when the page's
 * words are not edited in the CMS (the app, sign-in, the Mauritius page).
 *
 * @example
 * editorPreviewPath("/terms"); // "/cms-preview/legal/terms"
 */
export const editorPreviewPath = (pathname: string): string | null => {
  if (Object.hasOwn(pagePreviews, pathname)) {
    return `/cms-preview/${pagePreviews[pathname]}`;
  }

  return legalPreviews.includes(pathname)
    ? `/cms-preview/legal${pathname}`
    : null;
};

/** Whether `pathname` is the editor itself, the parent of the preview frame. */
export const isEditorPath = (pathname: string) => /^\/cms(\/|$)/.test(pathname);
