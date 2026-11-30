// This test compares the engine's frozen copies with the modules they came
// from, so it imports app code; that is allowed in core test files only.
import { describe, expect, it } from "vitest";

import { sortDocumentTypes } from "@/lib/market-place/document-labels";
import { documentBlueprints } from "@/lib/market-place/documents";
import { getFormSections } from "@/lib/market-place/form-sections";
import { getSampleValues } from "@/lib/market-place/sample-data";
import { templateStyles } from "@/lib/market-place/styles";
import { documentTypes } from "@/types/template";

import { TemplateDefinitionSchema } from "../schema/definition";
import { DocumentTypeRecordSchema } from "../schema/document-type";
import { EngineSnapshotSchema } from "../schema/snapshot";
import { ThemeDefinitionSchema } from "../schema/theme";
import { validateDefinition } from "../validate";
import { fromLegacyStyle } from "./from-legacy-style";
import { fromLegacyTemplate } from "./from-legacy-template";
import { fromTemplateSnapshot } from "./to-snapshot";

const convert = (type: (typeof documentTypes)[number]) => {
  const blueprint = documentBlueprints[type];

  return fromLegacyTemplate(
    {
      description: blueprint.description,
      documentType: type,
      fields: blueprint.fields,
      name: blueprint.name,
    },
    getSampleValues(type),
  );
};

describe("fromLegacyTemplate", () => {
  it.each(documentTypes)(
    "converts %s to a valid definition and type",
    (type) => {
      const { definition, type: record } = convert(type);

      expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(true);
      expect(DocumentTypeRecordSchema.safeParse(record).success).toBe(true);
      expect(
        validateDefinition(definition).filter(
          (issue) => issue.level === "error",
        ),
      ).toEqual([]);
    },
  );

  it.each(documentTypes)(
    "builds the same form as getFormSections for %s",
    (type) => {
      const { definition } = convert(type);
      const labelOf = (key: string) =>
        definition.fields.find((field) => field.key === key)?.label;

      expect(
        definition.form?.map((section) => ({
          fields: section.fields.map((key) => [
            key,
            section.labels?.[key] ?? labelOf(key),
          ]),
          id: section.id,
          title: section.title,
        })),
      ).toEqual(
        getFormSections(documentBlueprints[type].fields).map((section) => ({
          fields: section.fields.map((field) => [field.key, field.label]),
          id: section.id,
          title: section.title,
        })),
      );
    },
  );

  it("orders types the way sortDocumentTypes does", () => {
    const byOrder = [...documentTypes].sort(
      (a, b) => convert(a).type.sortOrder - convert(b).type.sortOrder,
    );

    expect(byOrder).toEqual(sortDocumentTypes(documentTypes));
  });

  it("lays out an invoice as parties, details, items, totals, then payment instructions", () => {
    const { definition } = convert("invoice");
    if (definition.layout.frame !== "standard") throw new Error("frame");

    expect(definition.layout.body.map((block) => block.id)).toEqual([
      "parties",
      "details",
      "items",
      "totals",
      "field-paymentInstructions",
    ]);
  });

  it("keeps receipt and purchase-order items as plain sections, with totals after them", () => {
    for (const type of ["receipt", "purchase-order"] as const) {
      const { definition } = convert(type);
      if (definition.layout.frame !== "standard") throw new Error("frame");
      const ids = definition.layout.body.map((block) => block.id);

      expect(ids.slice(2, 4)).toEqual(["field-items", "totals"]);
    }
  });

  it("puts the letter's salutation first and hides the letter headings", () => {
    const { definition } = convert("formal-business-letter");
    if (definition.layout.frame !== "standard") throw new Error("frame");
    const content = definition.layout.body.slice(2);

    expect(content.map((block) => block.id)).toEqual([
      "field-salutation",
      "field-body",
      "field-closing",
      "field-senderSignature",
    ]);
    expect(
      content.every(
        (block) => block.type === "field" && block.heading === "hidden",
      ),
    ).toBe(true);
  });

  it("leaves out the parties block when a type has no party fields", () => {
    const { definition } = convert("meeting-minutes-action-brief");
    if (definition.layout.frame !== "standard") throw new Error("frame");

    expect(definition.layout.body[0].id).toBe("details");
  });

  it("gives invoices and quotations today's automatic totals as compute", () => {
    const subtotal = convert("quotation").definition.fields.find(
      (field) => field.key === "subtotal",
    );
    const total = convert("invoice").definition.fields.find(
      (field) => field.key === "total",
    );

    expect(subtotal).toMatchObject({
      compute: "sum(items.amount)",
      overridable: true,
    });
    expect(total).toMatchObject({
      compute: "subtotal + tax",
      overridable: true,
    });
  });

  it("adds the party contact fields straight after each name", () => {
    const keys = convert("contract").definition.fields.map(
      (field) => field.key,
    );

    expect(keys.slice(1, 8)).toEqual([
      "fromName",
      "fromPhone",
      "fromEmail",
      "fromAddress",
      "toName",
      "toPhone",
      "toEmail",
    ]);
  });

  it("names the eyebrow after the template when it was renamed", () => {
    const { definition } = fromLegacyTemplate(
      {
        description: "",
        documentType: "contract",
        fields: documentBlueprints.contract.fields,
        name: "Retainer agreement",
      },
      {},
    );

    expect(definition.layout.header).toMatchObject({
      eyebrow: { text: "Retainer agreement" },
      titleFallback: { text: "Retainer agreement" },
    });
  });
});

describe("fromLegacyTemplate: logo", () => {
  it.each(documentTypes)(
    "puts the logo at the end of the %s header",
    (type) => {
      expect(convert(type).definition.layout.header.logo).toEqual({
        align: "end",
      });
    },
  );
});

describe("fromLegacyStyle", () => {
  it.each(templateStyles)("keeps $id as the theme's base", (style) => {
    const theme = fromLegacyStyle(style);

    expect(ThemeDefinitionSchema.safeParse(theme).success).toBe(true);
    expect(theme).toMatchObject({
      base: style.id,
      id: style.id,
      tier: style.tier,
    });
  });
});

describe("fromTemplateSnapshot", () => {
  it("builds a valid pre-engine snapshot from an old document's snapshot", () => {
    const snapshot = fromTemplateSnapshot(
      {
        description: documentBlueprints.invoice.description,
        documentType: "invoice",
        // An invoice saved before the recipient contact fields existed.
        fields: documentBlueprints.invoice.fields.filter(
          (field) => !["toEmail", "toPhone", "toBrn"].includes(field.key),
        ),
        name: documentBlueprints.invoice.name,
        style: templateStyles[1],
      },
      "modern-invoice",
    );

    expect(EngineSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(snapshot).toMatchObject({ catalogId: "modern-invoice", version: 0 });
    expect(
      snapshot.definition.fields.some((field) => field.key === "toBrn"),
    ).toBe(false);
  });
});
