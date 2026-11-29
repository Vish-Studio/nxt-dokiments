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
