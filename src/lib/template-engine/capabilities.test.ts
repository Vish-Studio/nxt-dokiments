import { describe, expect, it } from "vitest";

import { capabilities, fieldWithRole } from "./capabilities";
import { parseCatalogId, toCatalogId } from "./ids";
import { roleFamily } from "./roles";
import { cvDefinition, invoiceDefinition } from "./testing/definitions";

describe("capabilities", () => {
  it("derives an invoice's capabilities from its roles", () => {
    expect(capabilities(invoiceDefinition, { category: "billing" })).toEqual({
      billing: true,
      clientPrefill: true,
      companyGrouping: true,
      headlineAmount: true,
      isCv: false,
      senderPrefill: true,
      signable: false,
    });
  });

  it("marks a personal profile as a CV only when it has a person name", () => {
    expect(capabilities(cvDefinition, { category: "personal" }).isCv).toBe(
      true,
    );
    expect(capabilities(cvDefinition, { category: "report" }).isCv).toBe(false);
  });

  it("is signable only with a recipient signature", () => {
    const definition = structuredClone(invoiceDefinition);
    definition.fields.push({
      key: "recipientSignature",
      label: "Recipient signature",
      party: "recipient",
      role: "signature.recipient",
      type: "signature",
    });

    expect(capabilities(definition, { category: "billing" }).signable).toBe(
      true,
    );
  });
});

describe("fieldWithRole", () => {
  it("finds the field that carries a role", () => {
    expect(fieldWithRole(invoiceDefinition, "client.name")?.key).toBe("toName");
    expect(fieldWithRole(invoiceDefinition, "client.brn")).toBeUndefined();
  });
});

describe("roleFamily", () => {
  it("is the part before the dot", () => {
    expect(roleFamily("signature.recipient")).toBe("signature");
  });
});

describe("catalog IDs", () => {
  it("round-trips today's template IDs", () => {
    expect(toCatalogId("modern", "invoice")).toBe("modern-invoice");
    expect(parseCatalogId("classic-statement-of-work")).toEqual({
      definitionId: "statement-of-work",
      themeId: "classic",
    });
  });

  it("rejects IDs without a theme part or with an invalid one", () => {
    expect(parseCatalogId("invoice")).toBeNull();
    expect(parseCatalogId("Modern-invoice")).toBeNull();
  });
});
