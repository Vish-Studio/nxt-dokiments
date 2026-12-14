import { mauritiusPage } from "@/lib/website/local-pages";

export interface ChatContext {
  /** Mirrors `documentSharingEnabled`; injectable so tests can cover both. */
  sharingEnabled: boolean;
  signedIn: boolean;
}

/**
 * The public marketing pages, the only place the widget appears. A list of
 * what may show it, not of what hides it, so a new dashboard, admin, auth or
 * shared-document page never picks it up by accident. Add a new marketing page
 * here.
 */
const MARKETING_PATHS = [
  "/",
  "/cookies",
  "/features",
  "/for-companies",
  "/for-students",
  `/${mauritiusPage.slug}`,
  "/privacy",
  "/templates",
  "/terms",
];

export const isChatbotHidden = (pathname: string) =>
  !MARKETING_PATHS.includes(pathname);

/**
 * The three "Get started" questions: visitors get the questions people ask
 * before signing up; signed-in users browsing the website get how-to ones.
 *
 * @returns Intent ids from `chatIntents`.
 */
export const getStarterIntentIds = ({
  sharingEnabled,
  signedIn,
}: ChatContext): string[] => {
  if (!signedIn) return ["about", "create-invoice", "plans"];

  return [
    "create-invoice",
    sharingEnabled ? "sign-document" : "download-pdf",
    "templates",
  ];
};
