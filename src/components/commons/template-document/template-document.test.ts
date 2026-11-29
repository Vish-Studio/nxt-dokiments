import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getSampleValues, marketplaceTemplates } from "@/lib/market-place";

const mocks = vi.hoisted(() => ({ enabled: false }));

vi.mock("@/lib/template-engine-flag", () => ({
  get templateEngineRendererEnabled() {
    return mocks.enabled;
  },
}));

// Both renderers produce the same markup, so a marker tells them apart.
vi.mock("./engine-template-document", () => ({
  EngineTemplateDocument: () => createElement("p", null, "engine renderer"),
}));

const { LegacyTemplateDocument, TemplateDocument } =
  await import("./template-document");

const invoice = marketplaceTemplates.find((t) => t.id === "modern-invoice")!;
const render = (component: typeof TemplateDocument) =>
  renderToStaticMarkup(
    createElement(component, {
      template: invoice,
      values: getSampleValues("invoice"),
    }),
  );

afterEach(() => {
  mocks.enabled = false;
});

describe("TemplateDocument", () => {
  it("draws through the old renderer while the flag is off", () => {
    expect(render(TemplateDocument)).toBe(render(LegacyTemplateDocument));
  });

  it("draws through the engine while the flag is on", () => {
    mocks.enabled = true;

    expect(render(TemplateDocument)).toBe("<p>engine renderer</p>");
  });
});

describe("TemplateDocument: logo", () => {
  const logo = {
    height: 300,
    url: "/logos/owneruid/AbCdEfGhIjKlMnOpQrSt_-.png",
    width: 770,
  };
  const header = (html: string) => html.match(/<header[\s\S]*?<\/header>/)![0];
  const cv = marketplaceTemplates.find((t) => t.id === "classic-cv")!;
  const renderWith = (
    template = invoice,
    props: Record<string, unknown> = {},
  ) =>
    renderToStaticMarkup(
      createElement(LegacyTemplateDocument, {
        template,
        values: {
          ...getSampleValues(template.documentType),
          fromName: "Kestrel Studio",
        },
        ...props,
      }),
    );

  it("leaves the header exactly as it was without a logo", () => {
    const title = getSampleValues("invoice").title;

    expect(header(renderWith())).toBe(
      `<header class="bg-nox-noir px-6 py-6 text-white"><p class="font-title text-xs font-bold uppercase tracking-widest text-golden-harvest">Invoice</p><h2 class="mt-1 font-title text-2xl font-bold text-white">${title}</h2></header>`,
    );
  });

  it("leaves a CV's header exactly as it was without a logo", () => {
    const html = header(renderWith(cv));

    expect(html).toMatch(
      /^<header class="cv-header [^"]*"><div class="flex items-center gap-5"><div aria-hidden="true" class="cv-avatar-placeholder /,
    );
    expect(html).not.toContain("document-logo");
  });

  it("puts the logo at the far right, beside a title column that wraps", () => {
    const html = header(renderWith(invoice, { logo }));

    expect(html).toContain("flex items-center justify-between");
    expect(html).toContain('<div class="min-w-0 flex-1">');
    expect(html).toMatch(
      /<\/div><img alt="Kestrel Studio logo" class="document-logo[^"]*" draggable="false" height="300" src="\/logos\/owneruid\/AbCdEfGhIjKlMnOpQrSt_-\.png" width="770"\/><\/header>/,
    );
  });

  it("uses the print box with no breakpoint classes in the PDF layout", () => {
    const html = header(renderWith(invoice, { layout: "print", logo }));

    expect(html).toContain("max-h-12 max-w-44");
    expect(html).not.toMatch(/document-logo[^"]*sm:/);
  });

  it("puts a CV's logo first, reversed onto the name's row from sm up", () => {
    const html = header(renderWith(cv, { logo }));

    expect(html).toMatch(/^<header class="cv-header[^"]*flex flex-col/);
    expect(html).toContain("sm:flex-row-reverse");
    expect(html.indexOf("document-logo")).toBeLessThan(html.indexOf("<h2"));
  });

  it("draws no image for a logo from another site", () => {
    const html = renderWith(invoice, {
      logo: { ...logo, url: "https://evil.example/logo.png" },
    });

    expect(html).not.toContain("<img");
  });
});
