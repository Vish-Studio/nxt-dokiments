import { websiteFeatures } from "@/lib/website/features";

/** One link in the website's navigation. */
export type WebsiteNavItem = {
  /** A page (`/features`) or a section anchor (`/#faq`), so it works from every page. */
  href: string;
  label: string;
  /** A short line shown under the label in a dropdown. */
  description?: string;
  /** Sub-links, shown in a dropdown on the desktop bar and folded under their item in the phone menu. */
  children?: WebsiteNavItem[];
};

/**
 * The header's links, shared by the desktop bar and the phone menu. Kept to
 * six short labels so the bar never crowds the logo and auth buttons at `lg`
 * (1024px). Features is a dropdown: its sub-items are every feature, each
 * linking to its section on the one `/features` page. Subscription is the
 * homepage's `#pricing` section. Secondary links (how it
 * works, use cases, clients, CVs) are in the footer instead.
 */
export const headerNavItems: WebsiteNavItem[] = [
  {
    children: websiteFeatures.map((feature) => ({
      description: feature.summary,
      href: `/features#${feature.id}`,
      label: feature.label,
    })),
    href: "/features",
    label: "Features",
  },
  { href: "/for-students", label: "For students" },
  { href: "/for-companies", label: "For companies" },
  { href: "/templates", label: "Templates" },
  { href: "/#pricing", label: "Subscription" },
  { href: "/#faq", label: "FAQ" },
];

/** The footer's "Product" column: every page and homepage section worth jumping to. */
export const footerProductLinks: WebsiteNavItem[] = [
  { href: "/features", label: "Features" },
  { href: "/for-students", label: "For students" },
  { href: "/for-companies", label: "For companies" },
  { href: "/#workflow", label: "How it works" },
  { href: "/for-companies#use-cases", label: "Company use cases" },
  { href: "/for-students#cvs", label: "CVs for students" },
  { href: "/templates", label: "Templates" },
  { href: "/#pricing", label: "Subscription" },
  { href: "/#faq", label: "FAQ" },
  // A crawlable link to the local landing page, from every public page.
  { href: "/invoice-maker-mauritius", label: "Invoicing in Mauritius" },
];
