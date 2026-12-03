import type { FormSection } from "../schema/definition";
import {
  originalClientFieldLabels,
  originalCvListKeys,
  originalCvLists,
  originalCvPersonalKeys,
  originalDetailKeys,
  originalPartyKeys,
  originalPaymentKeys,
} from "./original-catalog";

/** The parts of an old field the form grouping looks at. */
type LegacyFormField = { key: string; type: string };

/**
 * The CV's sections: document details, personal details, about, then one
 * section per list (titled "(optional)" when the list may stay empty).
 */
const cvFormSections = (fields: readonly LegacyFormField[]): FormSection[] => {
  const sections: FormSection[] = [
    { fields: [], icon: "details", id: "details", title: "Document details" },
    { fields: [], icon: "personal", id: "personal", title: "Personal details" },
    { fields: [], icon: "about", id: "about", title: "About" },
    ...originalCvListKeys.map((key): FormSection => ({
      fields: [],
      icon: key,
      id: key,
      title: originalCvLists[key].isOptional
        ? `${originalCvLists[key].title} (optional)`
        : originalCvLists[key].title,
    })),
  ];
  const sectionFor = (key: string) => {
    if (originalCvPersonalKeys.includes(key)) return "personal";
    if ((originalCvListKeys as readonly string[]).includes(key)) return key;
    if (key === "skillsDisplay") return "skills";
    if (key === "additionalTitle") return "additional";
    return "about";
  };

  for (const field of fields) {
    sections
      .find((section) => section.id === sectionFor(field.key))!
      .fields.push(field.key);
  }

  return sections;
};

/**
 * Builds the explicit form for a converted definition, exactly as
 * `getFormSections` (`src/lib/market-place/form-sections.ts`) grouped the
 * old field list: the same sections, titles, order and client labels.
 *
 * Every section is returned, including empty ones, as `getFormSections` did;
 * the form hides empty sections.
 *
 * @param fields - The converted fields, party contacts included, in their
 * declared order.
 */
export const formFromLegacy = (
  fields: readonly LegacyFormField[],
): FormSection[] => {
  if (fields.some((field) => field.key === "jobTitle")) {
    return cvFormSections(fields);
  }

  const hasKey = (key: string) => fields.some((field) => field.key === key);
  const clientTitle = hasKey("partyTwo") ? "Receiving party" : "Client details";
  const sections: FormSection[] = [
    { fields: [], icon: "details", id: "details", title: "Document details" },
    {
      fields: [],
      icon: "from",
      id: "from",
      title: hasKey("partyOne") ? "Disclosing party" : "Your details",
    },
    { fields: [], icon: "to", id: "to", title: clientTitle },
    {
      fields: [],
      icon: "content",
      id: "content",
      title: hasKey("items") ? "Items" : "Content",
    },
    { fields: [], icon: "payment", id: "payment", title: "Amounts" },
    {
      fields: [],
      icon: "signatures",
      id: "signatures",
      title: "Signatures & closing",
    },
  ];
  const fromKeys: readonly string[] = originalPartyKeys.from;
  const toKeys: readonly string[] = originalPartyKeys.to;
  const sectionFor = ({ key, type }: LegacyFormField) => {
    if (fromKeys.includes(key)) return "from";
    if (toKeys.includes(key)) return "to";
    if (/signature/i.test(key) || key === "closing" || key === "approval") {
      return "signatures";
    }
    if (originalPaymentKeys.includes(key)) return "payment";
    if (
      type === "date" ||
      /Number$/.test(key) ||
      originalDetailKeys.includes(key)
    ) {
      return "details";
    }
    return "content";
  };

  for (const field of fields) {
    sections
      .find((section) => section.id === sectionFor(field))!
      .fields.push(field.key);
  }

  sections[1].fields.sort((a, b) => fromKeys.indexOf(a) - fromKeys.indexOf(b));
  sections[2].fields.sort((a, b) => toKeys.indexOf(a) - toKeys.indexOf(b));

  if (clientTitle === "Client details") {
    const labels = Object.fromEntries(
      sections[2].fields.flatMap((key) =>
        originalClientFieldLabels[key]
          ? [[key, originalClientFieldLabels[key]]]
          : [],
      ),
    );

    if (Object.keys(labels).length) {
      sections[2].labels = labels;
    }
  }

  return sections;
};
