import { describe, expect, it } from "vitest";

import { resolve, type ResolveInput } from "./resolve";
import type { ResolvedBlock } from "./schema/resolved";
import { cvDefinition, invoiceDefinition } from "./testing/definitions";

const base: Omit<ResolveInput, "definition" | "values"> = {
  templateName: "Standard Invoice",
  theme: { base: "classic", brandable: ["accent", "logo"] },
  typeName: "Invoice",
};

const body = (
  values: ResolveInput["values"],
  options?: ResolveInput["options"],
) => {
  const resolved = resolve({
    ...base,
    definition: invoiceDefinition,
    options,
    values,
  });
  if (resolved.frame !== "standard") throw new Error("frame");
  return resolved;
};
const block = <TKind extends ResolvedBlock["kind"]>(
  blocks: ResolvedBlock[],
  kind: TKind,
) =>
  blocks.find((item) => item.kind === kind) as Extract<
    ResolvedBlock,
    { kind: TKind }
  >;

describe("resolve: header", () => {
  it("uses the trimmed title, else the fallback, and never a placeholder", () => {
    expect(body({ title: "  INV for Acme " }).header.title).toBe(
      "INV for Acme",
    );
    expect(body({}, { showPlaceholders: true }).header).toEqual({
      eyebrow: "Invoice",
      kind: "header",
      title: "Invoice",
    });
  });
});

describe("resolve: logo", () => {
  const logo = {
    alt: "Acme Co. logo",
    height: 120,
    src: "/logos/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
    width: 320,
  };
  const withLogo = structuredClone(invoiceDefinition);
  withLogo.layout.header.logo = { align: "end" };
  const cvWithLogo = structuredClone(cvDefinition);
  cvWithLogo.layout.header.logo = { align: "end" };
  const header = (input: Partial<ResolveInput>) =>
    resolve({
      ...base,
      definition: withLogo,
      values: {},
      ...input,
    }).header;

  it("adds the logo to a header that opts in, on a theme that shows logos", () => {
    expect(header({ logo })).toMatchObject({
      logo: { ...logo, align: "end" },
    });
    expect(
      resolve({
        ...base,
        definition: cvWithLogo,
        logo,
        templateName: "Curriculum Vitae",
        typeName: "CV",
        values: {},
      }).header,
    ).toMatchObject({ kind: "profileHeader", logo: { align: "end" } });
  });

  it("leaves the logo out when the header, the theme or the document has none", () => {
    expect(header({ definition: invoiceDefinition, logo })).not.toHaveProperty(
      "logo",
    );
    expect(
      header({ logo, theme: { base: "classic", brandable: ["accent"] } }),
    ).not.toHaveProperty("logo");
    expect(header({})).not.toHaveProperty("logo");
  });

  it("keeps the side the header asks for", () => {
    const start = structuredClone(invoiceDefinition);
    start.layout.header.logo = { align: "start" };

    expect(header({ definition: start, logo })).toMatchObject({
      logo: { align: "start" },
    });
  });

  it("resolves a document without a logo exactly as before", () => {
    expect(header({})).toEqual(
      resolve({ ...base, definition: invoiceDefinition, values: {} }).header,
    );
  });
});

describe("resolve: fields", () => {
  it("prints empty fields blank outside the editor preview", () => {
    const grid = block(body({}).body, "fieldGrid");

    expect(grid.fields[0]).toMatchObject({
      isEmpty: true,
      isHighlighted: false,
      text: "",
    });
  });

  it("shows the placeholder or a dash in the preview, and highlights listed keys even when filled", () => {
    const grid = block(
      body(
        { invoiceNumber: "INV-7" },
        {
          highlightedFields: new Set(["invoiceNumber", "date"]),
          showPlaceholders: true,
        },
      ).body,
      "fieldGrid",
    );

    expect(grid.fields).toEqual([
      expect.objectContaining({ isHighlighted: true, text: "INV-7" }),
      expect.objectContaining({
        isEmpty: true,
        isHighlighted: true,
        text: "—",
      }),
    ]);
  });
});

describe("resolve: parties", () => {
  it("leaves out empty lines on a saved document and keeps the first line bold", () => {
    const parties = block(body({ fromName: "Studio" }).body, "parties");

    expect(parties.columns[0].rows).toEqual([
      expect.objectContaining({ isFirst: true, text: "Studio" }),
    ]);
    expect(parties.columns[1].rows).toEqual([]);
  });

  it("shows an empty name's placeholder in the preview and highlights it only when empty", () => {
    const parties = block(
      body(
        { fromName: "Studio" },
        {
          highlightedFields: new Set(["fromName", "toName"]),
          showPlaceholders: true,
        },
      ).body,
      "parties",
    );

    expect(parties.columns[0].rows[0].isHighlighted).toBe(false);
    expect(parties.columns[1].rows[0]).toMatchObject({
      isHighlighted: true,
      text: "—",
    });
  });
});

describe("resolve: line items", () => {
  const row = { description: "Design", price: "500", quantity: "2" };

  it("reads typed rows and the legacy JSON string as a table", () => {
    const typed = block(body({ items: [row] }).body, "lineItems");
    const legacy = block(
      body({ items: `dokiments-items-v1:${JSON.stringify([row])}` }).body,
      "lineItems",
    );

    expect(typed.content).toEqual({
      rows: [
        {
          amount: "1000.00",
          description: "Design",
          price: "500",
          quantity: "2",
        },
      ],
    });
    expect(legacy.content).toEqual(typed.content);
  });

  it("shows plain text, or one empty line, as lines", () => {
    expect(block(body({ items: "A\nB" }).body, "lineItems").content).toEqual({
      lines: ["A", "B"],
    });
    expect(block(body({}).body, "lineItems").content).toEqual({ lines: [""] });
  });

  it("prints a dash for a blank cell and an amount it cannot work out", () => {
    const items = block(
      body({ items: [{ description: "", price: "abc", quantity: "1" }] }).body,
      "lineItems",
    );

    expect(items.content).toEqual({
      rows: [{ amount: "—", description: "—", price: "abc", quantity: "1" }],
    });
  });
});

describe("resolve: sidebar", () => {
  const cv = (values: ResolveInput["values"]) => {
    const resolved = resolve({
      ...base,
      definition: cvDefinition,
      templateName: "Curriculum Vitae",
      typeName: "CV",
      values,
    });
    if (resolved.frame !== "sidebar") throw new Error("frame");
    return resolved;
  };

  it("uses the header placeholders and lists only filled contacts", () => {
    expect(cv({ email: " me@x.co " }).header).toEqual({
      contacts: [{ kind: "email", text: "me@x.co" }],
      jobTitle: { isEmpty: true, text: "Job title" },
      kind: "profileHeader",
      name: { isEmpty: true, text: "Your full name" },
    });
  });

  it("always shows the about placeholder and drops lists with no visible rows", () => {
    const resolved = cv({ skills: [{ level: "70", name: "" }] });

    expect(resolved.main[0]).toMatchObject({
      isEmpty: true,
      text: "A short biography about you.",
    });
    expect(resolved.aside).toEqual([]);
  });

  it("shows skills as chips when the display is a list, and clamps levels", () => {
    const resolved = cv({
      skills:
        "dokiments-cv-list-v1:" +
        JSON.stringify([{ level: "130", name: "Excel" }]),
      skillsDisplay: "list",
    });

    expect(resolved.aside[0]).toMatchObject({
      display: "chips",
      items: [{ level: 100, name: "Excel" }],
    });
  });
});
