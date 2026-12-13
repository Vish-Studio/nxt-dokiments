import cookies from "../../../content/legal/cookies.json";
import privacy from "../../../content/legal/privacy.json";
import terms from "../../../content/legal/terms.json";
import features from "../../../content/pages/features.json";
import forCompanies from "../../../content/pages/for-companies.json";
import forStudents from "../../../content/pages/for-students.json";
import home from "../../../content/pages/home.json";
import templates from "../../../content/pages/templates.json";
import settings from "../../../content/site/settings.json";

import type { LegalContent, PageContent, SiteSettings } from "./types";

/**
 * The website's words, read from `content/**` (edited through TinaCMS at
 * `/cms`). They are imported, not fetched, so the live site needs no CMS
 * server: a published edit is a commit to these files.
 */
export const pages = {
  features,
  "for-companies": forCompanies,
  "for-students": forStudents,
  home,
  templates,
} as unknown as Record<string, PageContent>;

export const legalPages = { cookies, privacy, terms } as unknown as Record<
  string,
  LegalContent
>;

export const siteSettings: SiteSettings = settings;

export type PageSlug = keyof typeof pages;

/** The class each page carries on `<main>`, so the visual editor matches the live page. */
export const pageClassNames: Record<string, string> = {
  features: "features-page",
  "for-companies": "companies-page",
  "for-students": "students-page",
  home: "landing",
  templates: "templates-page",
};
