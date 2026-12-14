import type { Template } from "tinacms";

type Field = Template["fields"][number];

export const accentOptions = [
  { label: "Golden", value: "bg-golden-harvest" },
  { label: "Pink", value: "bg-play-pink" },
  { label: "Teal", value: "bg-play-teal" },
  { label: "Purple", value: "bg-play-purple" },
  { label: "Blue", value: "bg-play-blue" },
  { label: "Amber", value: "bg-play-amber" },
];

export const iconOptions = [
  "AddressBook",
  "Briefcase",
  "Buildings",
  "Coins",
  "DeviceMobile",
  "FilePdf",
  "FilePlus",
  "FileText",
  "FolderSimpleStar",
  "GraduationCap",
  "Lightning",
  "Receipt",
  "ShieldCheck",
  "Stack",
  "Storefront",
  "Tag",
  "UsersThree",
];

export const str = (name: string, label: string): Field => ({
  label,
  name,
  type: "string",
});

export const text = (name: string, label: string): Field => ({
  label,
  name,
  type: "string",
  ui: { component: "textarea" },
});

export const accent = (name = "accent"): Field => ({
  label: "Colour",
  name,
  options: accentOptions,
  type: "string",
});

export const icon = (name = "icon"): Field => ({
  label: "Icon",
  name,
  options: iconOptions,
  type: "string",
});

/** A list of objects; `labelKey` names the field shown in the collapsed row. */
export const list = (
  name: string,
  label: string,
  labelKey: string,
  fields: Field[],
): Field => ({
  fields,
  label,
  list: true,
  name,
  type: "object",
  ui: {
    itemProps: (item: Record<string, unknown>) => ({
      label: String(item?.[labelKey] ?? label),
    }),
  },
});

export const strings = (name: string, label: string): Field => ({
  label,
  list: true,
  name,
  type: "string",
});

/** The heading every section starts with. */
export const heading: Field[] = [
  str("eyebrow", "Small label above the title"),
  str("title", "Title"),
  str("highlight", "Highlighted words (must appear in the title)"),
  text("description", "Description"),
];
