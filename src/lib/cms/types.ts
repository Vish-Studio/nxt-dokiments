/**
 * The shapes of the content in `content/**` (the fields in `tina/blocks.ts`).
 * Every field is optional: a missing one falls back to the default in code.
 */
type Content<T> = { [K in keyof T]?: T[K] | null };

export interface HeadingFields {
  description: string;
  eyebrow: string;
  highlight: string;
  title: string;
}

export type HeadingContent = Content<HeadingFields>;

export interface TitleDescription {
  description: string;
  title: string;
}

export interface PricingContent {
  description?: string | null;
  title?: string | null;
}

export interface PointsContent extends HeadingContent {
  ctaLabel?: string | null;
  points?: Array<Content<TitleDescription> | null> | null;
}

export interface HeroContent {
  steps?: Array<Content<{
    description: string;
    highlight: string;
    label: string;
    lead: string;
    title: string;
  }> | null> | null;
}

export interface StepsContent extends HeadingContent {
  steps?: Array<Content<TitleDescription> | null> | null;
}

export interface FeatureTabsContent extends HeadingContent {
  tabs?: Array<Content<TitleDescription & { linkLabel: string }> | null> | null;
}

export interface ConfidenceContent extends HeadingContent {
  cells?: Array<Content<TitleDescription> | null> | null;
}

export interface AudienceSplitContent extends HeadingContent {
  panels?: Array<
    | (Content<TitleDescription & { label: string; linkLabel: string }> & {
        points?: Array<string | null> | null;
      })
    | null
  > | null;
}

export interface TestimonialsContent extends HeadingContent {
  items?: Array<Content<{
    name: string;
    quote: string;
    role: string;
  }> | null> | null;
}

export interface FaqContent extends HeadingContent {
  items?: Array<Content<{ answer: string; question: string }> | null> | null;
}

export interface MarketplaceShowcaseContent extends HeadingContent {
  buttonLabel?: string | null;
  carouselTitle?: string | null;
}

export interface StyleSwitcherContent extends HeadingContent {
  buttonLabel?: string | null;
}

export interface TemplateStripContent {
  /** `{count}` is replaced with the number of templates. */
  title?: string | null;
}

export interface AudienceBenefitsContent extends HeadingContent {
  benefits?: Array<Content<
    TitleDescription & { accent: string; icon: string }
  > | null> | null;
}

export interface UseCasesContent extends HeadingContent {
  id?: string | null;
  items?: Array<Content<
    TitleDescription & {
      accent: string;
      href: string;
      icon: string;
      linkLabel: string;
      tag: string;
      templateId: string;
    }
  > | null> | null;
}

export interface ConversionCtaContent {
  description?: string | null;
  eyebrow?: string | null;
  placement?: string | null;
  title?: string | null;
}

export interface PageHeroContent extends HeadingContent {
  primaryHref?: string | null;
  primaryLabel?: string | null;
  secondaryHref?: string | null;
  secondaryLabel?: string | null;
  visual?: string | null;
}

export interface FeatureListContent {
  features?: Array<Content<{
    bullets: Array<string | null>;
    ctaHref: string;
    ctaLabel: string;
    description: string;
    id: string;
    label: string;
    summary: string;
    title: string;
  }> | null> | null;
}

export interface LegalContent {
  description?: string | null;
  sections?: Array<{
    bullets?: Array<string | null> | null;
    paragraphs?: Array<string | null> | null;
    title?: string | null;
  } | null> | null;
  title?: string | null;
  updatedAt?: string | null;
}

export interface SiteSettings {
  footerCta?: string | null;
  footerDescription?: string | null;
  footerTitle?: string | null;
  newsletterDescription?: string | null;
  newsletterTitle?: string | null;
}

/** A section of a page: its template name plus that template's fields. */
export type CmsBlock = { _template: string } & Record<string, unknown>;

export interface PageContent {
  blocks?: Array<CmsBlock | null> | null;
  description?: string | null;
  title?: string | null;
}
