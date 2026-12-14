import type { Template } from "tinacms";

import { accent, heading, icon, list, str, strings, text } from "./fields";

const point = [str("title", "Title"), text("description", "Description")];

const sectionWithPoints = (name: string, label: string): Template => ({
  fields: [
    ...heading,
    list("points", "Points", "title", point),
    str("ctaLabel", "Button label"),
  ],
  label,
  name,
});

/**
 * One template per section type. A page is an ordered list of these, so
 * editors can reorder, remove or add sections. The names are the keys the
 * renderer (`src/components/website/page-view/`) looks up.
 */
export const blockTemplates: Template[] = [
  {
    fields: [
      list("steps", "The three steps (in order)", "title", [
        str("title", "Step title"),
        str("label", "Short label"),
        str("lead", "Headline before the highlight"),
        str("highlight", "Highlighted end of the headline"),
        text("description", "Description"),
      ]),
    ],
    label: "Homepage hero",
    name: "hero",
  },
  {
    fields: [
      ...heading,
      list("steps", "Steps", "title", [
        str("title", "Title"),
        text("description", "Description"),
      ]),
    ],
    label: "How it works",
    name: "workflow",
  },
  {
    fields: [
      ...heading,
      list("tabs", "Tabs (in order)", "title", [
        str("title", "Title"),
        text("description", "Description"),
        str("linkLabel", "Link label"),
      ]),
    ],
    label: "Workspace tabs",
    name: "featureTabs",
  },
  {
    fields: [
      ...heading,
      list("cells", "Cards (in order)", "title", [
        str("title", "Title"),
        text("description", "Description"),
      ]),
    ],
    label: "Sign in once (cards)",
    name: "confidence",
  },
  {
    fields: [
      ...heading,
      list("panels", "Panels (students, companies)", "label", [
        str("label", "Label"),
        str("title", "Title"),
        text("description", "Description"),
        strings("points", "Points"),
        str("linkLabel", "Link label"),
      ]),
    ],
    label: "Who it's for",
    name: "audienceSplit",
  },
  {
    fields: [
      str("eyebrow", "Small label"),
      str("title", "Title"),
      text("description", "Description"),
      {
        label: "Show the documents picture",
        name: "withDocuments",
        type: "boolean",
      },
      str("placement", "Analytics name (leave as is)"),
    ],
    label: "Call to action banner",
    name: "conversionCta",
  },
  sectionWithPoints("mobileShowcase", "On your phone"),
  sectionWithPoints("cvShowcase", "CVs for students"),
  sectionWithPoints("clientsShowcase", "Client book"),
  sectionWithPoints("signShowcase", "Share and e-sign"),
  {
    fields: [
      ...heading,
      list("items", "Testimonials", "name", [
        str("name", "Name"),
        str("role", "Role"),
        text("quote", "Quote"),
      ]),
    ],
    label: "Testimonials",
    name: "testimonials",
  },
  {
    fields: [
      ...heading,
      list("items", "Questions", "question", [
        str("question", "Question"),
        text("answer", "Answer (use {documentTypes} for the live count)"),
      ]),
    ],
    label: "FAQ",
    name: "faq",
  },
  {
    fields: [
      str("eyebrow", "Small label above the title"),
      str("title", "Title"),
      str("highlight", "Highlighted words (must appear in the title)"),
      text("description", "Description"),
      str("primaryLabel", "Main button label"),
      str("primaryHref", "Main button link"),
      str("secondaryLabel", "Second button label (optional)"),
      str("secondaryHref", "Second button link"),
      {
        label: "Picture",
        name: "visual",
        options: [
          { label: "Dashboard", value: "dashboard" },
          { label: "CV editor", value: "cv" },
          { label: "My Documents", value: "documents" },
          { label: "Marketplace", value: "marketplace" },
        ],
        type: "string",
      },
    ],
    label: "Page hero",
    name: "pageHero",
  },
  {
    fields: [
      ...heading,
      list("benefits", "Benefits", "title", [
        str("title", "Title"),
        text("description", "Description"),
        accent(),
        icon(),
      ]),
    ],
    label: "Benefits grid",
    name: "audienceBenefits",
  },
  {
    fields: [
      ...heading,
      str("id", "Anchor id"),
      list("items", "Cards", "title", [
        str("title", "Title"),
        str("tag", "Tag"),
        text("description", "Description"),
        str("templateId", "Template shown (e.g. classic-invoice)"),
        str("linkLabel", "Link label"),
        str("href", "Link"),
        accent(),
        icon(),
      ]),
    ],
    label: "Use cases",
    name: "useCases",
  },
  {
    fields: [
      list("features", "Features (in order)", "label", [
        {
          label: "Feature",
          name: "id",
          options: [
            "dashboard",
            "marketplace",
            "my-templates",
            "documents",
            "clients",
            "pdf-export",
            "cvs",
            "sharing",
            "mobile",
          ],
          type: "string",
        },
        str("label", "Name in the menu"),
        str("summary", "Menu description"),
        str("title", "Title"),
        text("description", "Description"),
        strings("bullets", "Bullet points"),
        str("ctaLabel", "Button label"),
        str("ctaHref", "Button link"),
      ]),
    ],
    label: "Features list",
    name: "featureList",
  },
  {
    fields: [str("title", "Title"), text("description", "Description")],
    label: "Pricing plans",
    name: "pricing",
  },
  {
    fields: [str("title", "Title (use {count} for the template count)")],
    label: "Template count strip",
    name: "templateStrip",
  },
  {
    fields: [
      ...heading,
      str("buttonLabel", "Button label"),
      str("carouselTitle", "Carousel title"),
    ],
    label: "Real templates",
    name: "marketplaceShowcase",
  },
  {
    fields: [...heading, str("buttonLabel", "Button label")],
    label: "Template styles",
    name: "styleSwitcher",
  },
];
