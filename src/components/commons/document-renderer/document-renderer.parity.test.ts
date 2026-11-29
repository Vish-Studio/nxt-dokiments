import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LegacyTemplateDocument } from "@/components/commons/template-document/template-document";
import { documentLogoAlt } from "@/lib/branding/document-logo-alt";
import { writeCvList } from "@/lib/market-place/cv-lists";
import { documentBlueprints } from "@/lib/market-place/documents";
import { getSampleValues, marketplaceTemplates } from "@/lib/market-place";
import { templateStyles } from "@/lib/market-place/styles";
import { writeLineItems } from "@/lib/market-place/line-items";
import { resolve, type ResolveOptions } from "@/lib/template-engine";
import {
  fromLegacyStyle,
  fromLegacyTemplate,
  legacyTypeLabel,
} from "@/lib/template-engine/legacy";
import type { DocumentLogoSource } from "@/types/branding";
import type { MarketplaceTemplate } from "@/types/template";

import { DocumentRenderer } from "./document-renderer";

type Variant = {
  fieldSlots?: Partial<Record<string, ReactNode>>;
  logo?: DocumentLogoSource;
  name: string;
  options: Partial<ResolveOptions>;
  values: (template: MarketplaceTemplate) => Record<string, string>;
};

const allKeys = (template: MarketplaceTemplate) =>
  new Set(
    fromLegacyTemplate(template, {}).definition.fields.map(
      (field) => field.key,
    ),
  );

const structuredValues = (template: MarketplaceTemplate) => ({
  ...getSampleValues(template.documentType),
  certificates: writeCvList([
    { issuer: "ACCA", name: "Diploma", year: "2021" },
  ]),
  experience: writeCvList([
    {
      company: "Acme",
      description: "Led\nreporting",
      period: "2020 - Now",
      title: "Analyst",
    },
    { company: "", description: "", period: "", title: "" },
  ]),
  items: writeLineItems([
    { description: "Design", price: "500", quantity: "2" },
    { description: "", price: "abc", quantity: "1" },
  ]),
  languages: writeCvList([{ level: "130", name: "French" }]),
  skills: writeCvList([{ level: "64.6", name: "Excel" }]),
  skillsDisplay: "list",
});

const wideLogo: DocumentLogoSource = {
  height: 300,
  url: "/logos/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
  width: 770,
};
const tallLogo: DocumentLogoSource = {
  height: 900,
  url: "/logos/owneruid/ZyXwVuTsRqPoNmLkJiHg_-.webp",
  width: 400,
};

const variants: Variant[] = [
  {
    name: "sample values",
    options: {},
    values: (t) => getSampleValues(t.documentType),
  },
  { name: "empty values", options: {}, values: () => ({}) },
  {
    name: "empty with placeholders",
    options: { showPlaceholders: true },
    values: () => ({}),
  },
  {
    name: "sample values, placeholders and every field highlighted",
    options: { showPlaceholders: true },
    values: (t) => getSampleValues(t.documentType),
  },
  {
    name: "compact",
    options: { density: "compact" },
    values: (t) => getSampleValues(t.documentType),
  },
  {
    name: "print",
    options: { layout: "print" },
    values: (t) => getSampleValues(t.documentType),
  },
  {
    fieldSlots: { recipientSignature: createElement("span", null, "slot") },
    name: "a recipient signature slot",
    options: {},
    values: (t) => getSampleValues(t.documentType),
  },
  {
    name: "structured line items and lists",
    options: {},
    values: structuredValues,
  },
  {
    logo: wideLogo,
    name: "a wide logo",
    options: {},
    values: (t) => getSampleValues(t.documentType),
  },
  {
    logo: tallLogo,
    name: "a tall logo, empty values",
    options: {},
    values: () => ({}),
  },
  {
    logo: wideLogo,
    name: "a logo, compact",
    options: { density: "compact" },
    values: (t) => getSampleValues(t.documentType),
  },
  {
    logo: wideLogo,
    name: "a logo, print",
    options: { layout: "print" },
    values: (t) => getSampleValues(t.documentType),
  },
];

/** Sorts the tokens inside every class attribute; their order never changes the result. */
const normalise = (html: string) =>
  html.replace(
    /class="([^"]*)"/g,
    (_, classes: string) =>
      `class="${classes.split(/\s+/).filter(Boolean).sort().join(" ")}"`,
  );

const firstDifference = (a: string, b: string) => {
  let index = 0;
  while (index < a.length && a[index] === b[index]) index += 1;
  return `at ${index}:\nold: …${a.slice(Math.max(0, index - 80), index + 80)}…\nnew: …${b.slice(Math.max(0, index - 80), index + 80)}…`;
};

const renderBoth = (
  template: MarketplaceTemplate,
  values: Record<string, string>,
  options: Partial<ResolveOptions>,
  fieldSlots?: Variant["fieldSlots"],
  logo?: DocumentLogoSource,
) => {
  const highlightedFields =
    options.showPlaceholders && values !== undefined
      ? allKeys(template)
      : undefined;
  const old = renderToStaticMarkup(
    createElement(LegacyTemplateDocument, {
      density: options.density,
      fieldSlots,
      highlightedFields,
      layout: options.layout,
      logo,
      showPlaceholders: options.showPlaceholders,
      template,
      values,
    }),
  );
  const { definition } = fromLegacyTemplate(template, {});
  const resolved = resolve({
    definition,
    ...(logo
      ? {
          logo: {
            alt: documentLogoAlt(template.documentType, values),
            height: logo.height,
            src: logo.url,
            width: logo.width,
          },
        }
      : {}),
    options: { ...options, highlightedFields: highlightedFields ?? new Set() },
    templateName: template.name,
    theme: fromLegacyStyle(template.style),
    typeName: legacyTypeLabel(template.documentType),
    values,
  });
  const next = renderToStaticMarkup(
    createElement(DocumentRenderer, { resolved, slots: fieldSlots }),
  );

  return { next: normalise(next), old: normalise(old) };
};

describe("DocumentRenderer parity with the old TemplateDocument", () => {
  for (const variant of variants) {
    describe(variant.name, () => {
      it.each(
        marketplaceTemplates.map(
          (template) => [template.id, template] as const,
        ),
      )("%s", (_, template) => {
        const { next, old } = renderBoth(
          template,
          variant.values(template),
          variant.options,
          variant.fieldSlots,
          variant.logo,
        );

        if (variant.logo) {
          expect(next).toContain('class="block document-logo');
        }

        if (next !== old) {
          expect.fail(firstDifference(old, next));
        }
      });
    });
  }

  describe("legacy snapshots", () => {
    const style = templateStyles[0];

    it("an invoice saved before the recipient contact fields existed", () => {
      const template: MarketplaceTemplate = {
        description: documentBlueprints.invoice.description,
        documentType: "invoice",
        fields: documentBlueprints.invoice.fields.filter(
          (field) => !["toBrn", "toEmail", "toPhone"].includes(field.key),
        ),
        id: "classic-invoice",
        name: documentBlueprints.invoice.name,
        style,
        tier: style.tier,
      };
      const { next, old } = renderBoth(template, getSampleValues("invoice"), {
        showPlaceholders: true,
      });

      expect(next).toBe(old);
    });

    it("a contract renamed by its author", () => {
      const template = {
        ...marketplaceTemplates.find((t) => t.id === "modern-contract")!,
        name: "Retainer agreement",
      };
      const { next, old } = renderBoth(template, {}, {});

      expect(next).toBe(old);
    });

    it("a CV whose lists are legacy plain text", () => {
      const template = marketplaceTemplates.find(
        (t) => t.id === "brutalist-cv",
      )!;
      const { next, old } = renderBoth(
        template,
        {
          about: " Hello ",
          experience: "Analyst at Acme\nSince 2020",
          skills: "Excel, Word",
        },
        { density: "compact" },
      );

      expect(next).toBe(old);
    });
  });
});
