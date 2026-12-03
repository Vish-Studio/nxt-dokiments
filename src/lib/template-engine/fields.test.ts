import { describe, expect, it } from "vitest";

import {
  clampLevel,
  fieldValueToPlainText,
  isFieldValueEmpty,
  parseFieldValue,
  readLineItemRows,
  readListRows,
} from "./fields";
import type { FieldDefinition, FieldOfType } from "./schema/field";

const items: FieldDefinition = {
  key: "items",
  label: "Items",
  type: "lineItems",
};
const skills: FieldOfType<"list"> = {
  addLabel: "Add skill",
  defaultItem: { level: "70", name: "" },
  itemFields: [
    { key: "name", label: "Skill", type: "text" },
    { key: "level", label: "Level", type: "level" },
  ],
  itemLabel: "Skills",
  key: "skills",
  label: "Skills",
  primaryKey: "name",
  type: "list",
};
const text: FieldDefinition = {
  key: "notes",
  label: "Notes",
  type: "multiline",
};
const row = { description: "Design", price: "500", quantity: "2" };

describe("readLineItemRows", () => {
  it("reads typed rows and the legacy prefixed JSON", () => {
    expect(readLineItemRows([row])).toEqual([row]);
    expect(
      readLineItemRows(`dokiments-items-v1:${JSON.stringify([row])}`),
    ).toEqual([row]);
  });

  it("returns null for plain text, malformed JSON and rows with missing cells", () => {
    expect(readLineItemRows("Design — 2 — 500")).toBeNull();
    expect(readLineItemRows("dokiments-items-v1:{oops")).toBeNull();
    expect(readLineItemRows([{ description: "Design" }])).toBeNull();
  });
});

describe("readListRows", () => {
  it("spreads legacy plain text over the default item, keeping it untrimmed", () => {
    expect(readListRows(skills, " Excel\nWord ")).toEqual([
      { level: "70", name: " Excel\nWord " },
    ]);
  });

  it("reads typed rows and the legacy prefixed JSON", () => {
    const rows = [{ level: "90", name: "Excel" }];

    expect(readListRows(skills, rows)).toEqual(rows);
    expect(
      readListRows(skills, `dokiments-cv-list-v1:${JSON.stringify(rows)}`),
    ).toEqual(rows);
  });

  it("returns no rows for a blank value", () => {
    expect(readListRows(skills, "  ")).toEqual([]);
    expect(readListRows(skills, undefined)).toEqual([]);
  });
});

describe("parseFieldValue", () => {
  it("keeps legacy plain-text line items as a string, so they render as lines", () => {
    expect(parseFieldValue(items, "Design — 2 — 500")).toBe("Design — 2 — 500");
  });

  it("turns anything unexpected into an empty value instead of throwing", () => {
    expect(parseFieldValue(text, 42)).toBe("");
    expect(parseFieldValue(items, { rows: [] })).toBe("");
    expect(parseFieldValue(skills, null)).toEqual([]);
  });
});

describe("isFieldValueEmpty", () => {
  it("treats blank text, all-blank line items and a list without visible rows as empty", () => {
    expect(isFieldValueEmpty(text, "   ")).toBe(true);
    expect(
      isFieldValueEmpty(items, [{ description: " ", price: "", quantity: "" }]),
    ).toBe(true);
    expect(isFieldValueEmpty(skills, [{ level: "70", name: "" }])).toBe(true);
  });

  it("treats filled values as filled", () => {
    expect(isFieldValueEmpty(text, "Hello")).toBe(false);
    expect(isFieldValueEmpty(items, [row])).toBe(false);
    expect(isFieldValueEmpty(skills, "Excel")).toBe(false);
  });
});

describe("fieldValueToPlainText", () => {
  it("writes one line per line item and per list row", () => {
    expect(fieldValueToPlainText(items, [row])).toBe("Design, 2 x 500");
    expect(
      fieldValueToPlainText(skills, [{ level: "80", name: "Excel" }]),
    ).toBe("Excel");
  });
});

describe("clampLevel", () => {
  it("rounds, clamps and falls back to 0", () => {
    expect(clampLevel("64.6")).toBe(65);
    expect(clampLevel("140")).toBe(100);
    expect(clampLevel("-3")).toBe(0);
    expect(clampLevel("high")).toBe(0);
  });
});
