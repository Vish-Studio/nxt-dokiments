import { describe, expect, it } from "vitest";

import type { TemplateDefinition } from "./schema/definition";
import { cvDefinition, invoiceDefinition } from "./testing/definitions";
import { validateDefinition } from "./validate";

const copy = (definition: TemplateDefinition) => structuredClone(definition);
const messages = (definition: TemplateDefinition) =>
  validateDefinition(definition).map(
    (issue) => `${issue.level}: ${issue.message}`,
  );

describe("validateDefinition", () => {
  it("finds nothing wrong with the fixtures", () => {
    expect(validateDefinition(invoiceDefinition)).toEqual([]);
    expect(validateDefinition(cvDefinition)).toEqual([]);
  });

  it("reports a duplicate field key", () => {
    const definition = copy(invoiceDefinition);
    definition.fields.push({
      key: "notes",
      label: "More notes",
      type: "multiline",
    });

    expect(messages(definition)).toContain(
      'error: The key "notes" is used by more than one field.',
    );
  });

  it("reports a role used twice and a role on the wrong field type", () => {
    const definition = copy(invoiceDefinition);
    definition.fields.push({
      key: "client",
      label: "Client",
      role: "client.name",
      type: "text",
    });
    definition.fields.push({
      key: "when",
      label: "When",
      role: "money.total",
      type: "date",
    });

    expect(messages(definition)).toEqual(
      expect.arrayContaining([
        'error: The role "client.name" is already used by "toName".',
        'error: The role "money.total" cannot be used on a date field.',
      ]),
    );
  });

  it("reports a block naming a missing field, with the setting's path", () => {
    const definition = copy(invoiceDefinition);
    if (definition.layout.frame !== "standard") throw new Error("fixture");
    definition.layout.body.push({
      field: "missing",
      id: "field-missing",
      type: "field",
    });

    expect(validateDefinition(definition)).toContainEqual({
      level: "error",
      message: 'There is no field "missing".',
      path: ["layout", "body", 5, "field"],
    });
  });

  it("reports a block that cannot show the field's type", () => {
    const definition = copy(invoiceDefinition);
    if (definition.layout.frame !== "standard") throw new Error("fixture");
    definition.layout.body.push({
      id: "totals-2",
      rows: [{ field: "notes" }],
      type: "totals",
    });

    expect(messages(definition)).toContain(
      'error: A totals block cannot show the multiline field "notes".',
    );
  });

  it("reports a duplicate block ID, including inside columns", () => {
    const definition = copy(invoiceDefinition);
    if (definition.layout.frame !== "standard") throw new Error("fixture");
    definition.layout.body.push({
      columns: [
        { blocks: [{ id: "details", type: "divider" }] },
        { blocks: [] },
      ],
      id: "columns",
      ratio: "1:1",
      type: "columns",
    });

    expect(messages(definition)).toContain(
      'error: The block ID "details" is used more than once.',
    );
  });

  it("reports a placeholder that names no field", () => {
    const definition = copy(invoiceDefinition);
    if (definition.layout.frame !== "standard") throw new Error("fixture");
    definition.layout.body.push({
      id: "terms",
      text: "Pay by {{dueDate}}.",
      type: "text",
    });

    expect(messages(definition)).toContain(
      "error: The placeholder {{dueDate}} names no field.",
    );
  });

  it("reports list settings that name no item field", () => {
    const definition = copy(cvDefinition);
    if (definition.layout.frame !== "sidebar") throw new Error("fixture");
    const skills = definition.layout.aside[0];
    if (skills.type !== "skills") throw new Error("fixture");
    skills.levelKey = "proficiency";

    expect(messages(definition)).toContain(
      'error: "proficiency" is not one of the list\'s item fields.',
    );
  });

  it("reports a list whose primary key is not an item field", () => {
    const definition = copy(cvDefinition);
    const list = definition.fields.find((field) => field.type === "list");
    if (list?.type !== "list") throw new Error("fixture");
    list.primaryKey = "title";

    expect(messages(definition)).toContain(
      'error: "title" is not one of this list\'s item fields.',
    );
  });

  it("warns about a field an explicit form leaves out and no block shows", () => {
    const definition = copy(invoiceDefinition);
    definition.fields.push({
      key: "internal",
      label: "Internal note",
      type: "text",
    });
    definition.form = [
      { fields: ["title"], icon: "details", id: "details", title: "Details" },
    ];

    expect(messages(definition)).toContain(
      'warning: "Internal note" is not shown in the layout or the form.',
    );
  });

  it("does not warn when the form is derived, because a derived form shows every field", () => {
    const definition = copy(invoiceDefinition);
    definition.fields.push({
      key: "internal",
      label: "Internal note",
      type: "text",
    });

    expect(validateDefinition(definition)).toEqual([]);
  });

  it("reports a form section naming a missing field", () => {
    const definition = copy(invoiceDefinition);
    definition.form = [
      { fields: ["nope"], icon: "details", id: "details", title: "Details" },
    ];

    expect(messages(definition)).toContain('error: There is no field "nope".');
  });
});
