import type { TemplateDefinition } from "../schema/definition";

/**
 * A small, valid invoice definition for tests. Each test copies it with
 * `structuredClone` before changing anything.
 */
export const invoiceDefinition: TemplateDefinition = {
  fields: [
    { key: "title", label: "Title", role: "document.title", type: "text" },
    {
      key: "invoiceNumber",
      label: "Invoice number",
      role: "document.number",
      type: "text",
    },
    { key: "fromName", label: "From", role: "sender.name", type: "text" },
    { key: "toName", label: "To", role: "client.name", type: "text" },
    { key: "date", label: "Issue date", role: "document.date", type: "date" },
    {
      key: "items",
      label: "Line items",
      role: "items.lines",
      type: "lineItems",
    },
    {
      compute: "sum(items.amount)",
      key: "subtotal",
      label: "Subtotal",
      overridable: true,
      role: "money.subtotal",
      type: "money",
    },
    { key: "total", label: "Total", role: "money.total", type: "money" },
    { key: "notes", label: "Notes", type: "multiline" },
  ],
  layout: {
    body: [
      {
        columns: [
          { fields: ["fromName"], label: "From" },
          { fields: ["toName"], label: "To" },
        ],
        id: "parties",
        type: "parties",
      },
      { fields: ["invoiceNumber", "date"], id: "details", type: "fieldGrid" },
      { display: "table", field: "items", id: "items", type: "lineItems" },
      {
        id: "totals",
        rows: [{ field: "subtotal" }, { field: "total" }],
        type: "totals",
      },
      { field: "notes", id: "field-notes", type: "field" },
    ],
    frame: "standard",
    header: {
      eyebrow: "typeName",
      id: "header",
      titleFallback: "typeName",
      titleField: "title",
      type: "header",
    },
  },
  sampleValues: { title: "Invoice", toName: "Acme Co." },
  schemaVersion: 1,
};

/** A small, valid CV definition for tests (sidebar frame, list fields). */
export const cvDefinition: TemplateDefinition = {
  fields: [
    { key: "fullName", label: "Full name", role: "person.name", type: "text" },
    {
      key: "jobTitle",
      label: "Job title",
      role: "person.jobTitle",
      type: "text",
    },
    { key: "email", label: "Email", role: "person.email", type: "text" },
    { key: "about", label: "About", role: "person.about", type: "multiline" },
    {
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
    },
    {
      key: "skillsDisplay",
      label: "Skills display",
      options: [
        { label: "Bars", value: "" },
        { label: "Plain list", value: "list" },
      ],
      type: "select",
    },
  ],
  layout: {
    aside: [
      {
        displayField: "skillsDisplay",
        field: "skills",
        heading: "Skills",
        id: "skills",
        levelKey: "level",
        nameKey: "name",
        type: "skills",
      },
    ],
    frame: "sidebar",
    header: {
      contactFields: ["email"],
      id: "profile",
      jobTitleField: "jobTitle",
      jobTitlePlaceholder: "Job title",
      nameField: "fullName",
      namePlaceholder: "Your full name",
      type: "profileHeader",
    },
    main: [
      {
        field: "about",
        heading: "About",
        id: "about",
        placeholder: "A short biography about you.",
        type: "about",
      },
    ],
  },
  sampleValues: {},
  schemaVersion: 1,
};
