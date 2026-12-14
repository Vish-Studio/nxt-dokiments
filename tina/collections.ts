import type { Collection } from "tinacms";

import { blockTemplates } from "./blocks";
import { list, str, strings, text } from "./fields";

const noCreateDelete = { allowedActions: { create: false, delete: false } };

export const collections: Collection[] = [
  {
    fields: [
      str("title", "Search title"),
      text("description", "Search description"),
      {
        label: "Sections (drag to reorder)",
        list: true,
        name: "blocks",
        templates: blockTemplates,
        type: "object",
      },
    ],
    format: "json",
    label: "Pages",
    name: "page",
    path: "content/pages",
    ui: {
      ...noCreateDelete,
      router: ({ document }) => `/cms-preview/${document._sys.filename}`,
    },
  },
  {
    fields: [
      str("title", "Page title"),
      text("description", "Intro"),
      str("updatedAt", "Last updated"),
      list("sections", "Sections", "title", [
        str("title", "Heading"),
        strings("paragraphs", "Paragraphs"),
        strings("bullets", "Bullet points"),
      ]),
    ],
    format: "json",
    label: "Legal pages",
    name: "legal",
    path: "content/legal",
    ui: {
      ...noCreateDelete,
      router: ({ document }) => `/cms-preview/legal/${document._sys.filename}`,
    },
  },
  {
    fields: [
      str("footerTitle", "Footer headline"),
      text("footerDescription", "Footer text"),
      str("footerCta", "Footer button label"),
      str("newsletterTitle", "Newsletter box title"),
      text("newsletterDescription", "Newsletter box text"),
    ],
    format: "json",
    label: "Site settings",
    name: "site",
    path: "content/site",
    ui: {
      ...noCreateDelete,
      router: () => "/cms-preview/home",
    },
  },
];
