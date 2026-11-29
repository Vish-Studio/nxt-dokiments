import { describe, expect, it } from "vitest";
import { z } from "zod";

import { cvDefinition, invoiceDefinition } from "../testing/definitions";
import { BrandingSchema } from "./branding";
import { TemplateDefinitionSchema } from "./definition";
import { EngineSnapshotSchema } from "./snapshot";
import { ThemeDefinitionSchema } from "./theme";

describe("TemplateDefinitionSchema", () => {
  it("accepts the standard and sidebar fixtures", () => {
    expect(TemplateDefinitionSchema.safeParse(invoiceDefinition).success).toBe(
      true,
    );
    expect(TemplateDefinitionSchema.safeParse(cvDefinition).success).toBe(true);
  });

  it("rejects a field key that is not camelCase", () => {
    const definition = structuredClone(invoiceDefinition);
    definition.fields[0].key = "Invoice-Title";

    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(false);
  });

  it("rejects an unknown role", () => {
    const definition = structuredClone(invoiceDefinition) as unknown as {
      fields: { role?: string }[];
    };
    definition.fields[0].role = "client.nickname";

    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(false);
  });

  it("accepts a logo at the end of the CV header, never one that replaces the avatar", () => {
    const definition = structuredClone(cvDefinition) as unknown as {
      layout: { header: Record<string, unknown> };
    };

    definition.layout.header.logo = { align: "end" };
    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(true);

    definition.layout.header.logo = { replaceAvatar: true };
    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(false);
  });

  it("rejects a sidebar block in the standard body", () => {
    const definition = structuredClone(invoiceDefinition) as unknown as {
      layout: { body: unknown[] };
    };
    definition.layout.body.push({
      field: "notes",
      heading: "About",
      id: "about",
      placeholder: "",
      type: "about",
    });

    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(false);
  });

  it("rejects columns nested inside columns", () => {
    const inner = {
      columns: [{ blocks: [] }, { blocks: [] }],
      id: "inner",
      ratio: "1:1",
      type: "columns",
    };
    const definition = structuredClone(invoiceDefinition) as unknown as {
      layout: { body: unknown[] };
    };
    definition.layout.body.push({
      columns: [{ blocks: [inner] }, { blocks: [] }],
      id: "outer",
      ratio: "1:1",
      type: "columns",
    });

    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(false);
  });

  it("requires exactly two columns", () => {
    const definition = structuredClone(invoiceDefinition) as unknown as {
      layout: { body: unknown[] };
    };
    definition.layout.body.push({
      columns: [{ blocks: [] }],
      id: "one",
      ratio: "1:1",
      type: "columns",
    });

    expect(TemplateDefinitionSchema.safeParse(definition).success).toBe(false);
  });
});

describe("ThemeDefinitionSchema", () => {
  const theme = {
    base: "modern",
    brandable: ["accent", "logo"],
    description: "Bold headers and accent blocks.",
    id: "modern",
    name: "Modern",
    sortOrder: 1,
    tier: "silver",
  };

  it("accepts a theme without overrides", () => {
    expect(ThemeDefinitionSchema.safeParse(theme).success).toBe(true);
  });

  it("rejects a theme ID with a hyphen, which would make catalog IDs ambiguous", () => {
    expect(
      ThemeDefinitionSchema.safeParse({ ...theme, id: "dark-modern" }).success,
    ).toBe(false);
  });

  it("rejects an override colour that is not #rrggbb", () => {
    expect(
      ThemeDefinitionSchema.safeParse({
        ...theme,
        overrides: { accent: "gold" },
      }).success,
    ).toBe(false);
  });
});

describe("BrandingSchema", () => {
  it("accepts the uploaded file's facts and refuses a size over 1 MB", () => {
    const logoFile = { name: "logo.png", sizeBytes: 20_000, uploadedAt: 1 };

    expect(BrandingSchema.safeParse({ logoFile, updatedAt: 0 }).success).toBe(
      true,
    );
    expect(
      BrandingSchema.safeParse({
        logoFile: { ...logoFile, sizeBytes: 1_048_577 },
        updatedAt: 0,
      }).success,
    ).toBe(false);
  });

  it("only accepts a logo path in a logo folder and a /logos URL", () => {
    const logo = {
      contentType: "image/png",
      height: 10,
      path: "branding/u1/AbCdEfGhIjKlMnOpQrSt_-.png",
      url: "/logos/u1/AbCdEfGhIjKlMnOpQrSt_-.png",
      width: 10,
    };

    expect(BrandingSchema.safeParse({ logo, updatedAt: 0 }).success).toBe(true);
    expect(
      BrandingSchema.safeParse({
        logo: { ...logo, url: "https://example.com/logo.png" },
        updatedAt: 0,
      }).success,
    ).toBe(false);
    expect(
      BrandingSchema.safeParse({
        logo: { ...logo, path: "uploads/u1/logo.png" },
        updatedAt: 0,
      }).success,
    ).toBe(false);
  });

  it("rejects an SVG logo", () => {
    const result = BrandingSchema.safeParse({
      logo: {
        contentType: "image/svg+xml",
        height: 10,
        path: "branding/u1/AbCdEfGhIjKlMnOpQrSt_-.svg",
        url: "/logos/u1/AbCdEfGhIjKlMnOpQrSt_-.svg",
        width: 10,
      },
      updatedAt: 0,
    });

    expect(result.success).toBe(false);
  });
});

describe("JSON Schema", () => {
  it("converts every stored schema, so other services can validate against them", () => {
    for (const schema of [
      TemplateDefinitionSchema,
      ThemeDefinitionSchema,
      BrandingSchema,
      EngineSnapshotSchema,
    ]) {
      expect(() => z.toJSONSchema(schema)).not.toThrow();
    }
  });
});
