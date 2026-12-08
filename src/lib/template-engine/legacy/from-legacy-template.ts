import type { Role } from "../roles";
import type { BodyBlock, Layout, SidebarBlock } from "../schema/block";
import type { TemplateDefinition } from "../schema/definition";
import type {
  DocumentCategory,
  DocumentTypeIcon,
  DocumentTypeRecord,
} from "../schema/document-type";
import type { FieldDefinition } from "../schema/field";
import type { DocumentValues } from "../schema/values";
import { formFromLegacy } from "./form-from-legacy";
import {
  originalBlueprints,
  originalCvListKeys,
  originalCvLists,
  originalFeaturedTypes,
  originalOptionalFieldKeys,
  originalTypeLabels,
} from "./original-catalog";

/** A field as the catalog declared it before the engine. */
export type LegacyField = {
  key: string;
  label: string;
  placeholder?: string;
  type: "date" | "number" | "text" | "textarea";
};

/** A template or document snapshot as it existed before the engine. */
export type LegacyTemplate = {
  description: string;
  documentType: string;
  fields: readonly LegacyField[];
  name: string;
};

type TypeFacts = {
  category: DocumentCategory;
  icon: DocumentTypeIcon;
};

const typeFacts: Record<string, TypeFacts> = {
  "change-order": { category: "agreement", icon: "FileTextIcon" },
  contract: { category: "agreement", icon: "HandshakeIcon" },
  "contract-addendum": { category: "agreement", icon: "FilePlusIcon" },
  cv: { category: "personal", icon: "UserRectangleIcon" },
  "formal-business-letter": { category: "letter", icon: "EnvelopeSimpleIcon" },
  invoice: { category: "billing", icon: "ReceiptIcon" },
  "letter-of-intent": { category: "letter", icon: "BriefcaseIcon" },
  "meeting-minutes-action-brief": { category: "report", icon: "NotepadIcon" },
  nda: { category: "agreement", icon: "ShieldCheckIcon" },
  "project-status-report": { category: "report", icon: "TrendUpIcon" },
  proposal: { category: "agreement", icon: "NotePencilIcon" },
  "purchase-order": { category: "billing", icon: "ShoppingCartSimpleIcon" },
  quotation: { category: "billing", icon: "TagIcon" },
  receipt: { category: "billing", icon: "CurrencyDollarIcon" },
  "statement-of-work": { category: "agreement", icon: "FileTextIcon" },
};

const billingTypes = new Set([
  "invoice",
  "purchase-order",
  "quotation",
  "receipt",
]);
const tableTypes = new Set(["invoice", "quotation"]);

const primaryDateKeys: Record<string, string> = {
  contract: "effectiveDate",
  "contract-addendum": "effectiveDate",
  "meeting-minutes-action-brief": "meetingDate",
  nda: "effectiveDate",
  "project-status-report": "reportDate",
  receipt: "paymentDate",
  "statement-of-work": "startDate",
};

const keyRoles: Record<string, Role> = {
  additionalFee: "money.extra",
  amountPaid: "money.paid",
  dueDate: "document.dueDate",
  fromAddress: "sender.address",
  fromEmail: "sender.email",
  fromName: "sender.name",
  fromPhone: "sender.phone",
  partyOne: "sender.name",
  partyOneAddress: "sender.address",
  partyTwo: "client.name",
  partyTwoAddress: "client.address",
  recipientSignature: "signature.recipient",
  reference: "document.reference",
  senderSignature: "signature.sender",
  subtotal: "money.subtotal",
  tax: "money.tax",
  title: "document.title",
  toAddress: "client.address",
  toBrn: "client.brn",
  toEmail: "client.email",
  toName: "client.name",
  toPhone: "client.phone",
  total: "money.total",
  validUntil: "document.validUntil",
};

const numberKeys = new Set([
  "changeOrderNumber",
  "invoiceNumber",
  "poNumber",
  "quoteNumber",
  "receiptNumber",
]);
const feeKeys = new Set(["fee", "price", "projectFee"]);
const moneyKeys = new Set([
  ...feeKeys,
  "additionalFee",
  "amountPaid",
  "subtotal",
  "tax",
  "total",
]);

const cvRoles: Record<string, Role> = {
  about: "person.about",
  email: "person.email",
  fullName: "person.name",
  jobTitle: "person.jobTitle",
  location: "person.location",
  phone: "person.phone",
  website: "person.website",
};

/** The party keys today's renderer keeps out of the field grid. */
const partyFieldKeys = new Set([
  "fromAddress",
  "fromEmail",
  "fromName",
  "fromPhone",
  "partyOne",
  "partyOneAddress",
  "partyTwo",
  "partyTwoAddress",
  "toAddress",
  "toBrn",
  "toEmail",
  "toName",
  "toPhone",
]);

/** Today's party columns, with their keys in the order rows are printed. */
const partyColumns = [
  {
    fields: ["fromName", "fromPhone", "fromEmail", "fromAddress"],
    label: "From",
  },
  {
    fields: ["toName", "toPhone", "toEmail", "toAddress", "toBrn"],
    label: "To",
  },
  { fields: ["partyOne", "partyOneAddress"], label: "Disclosing party" },
  { fields: ["partyTwo", "partyTwoAddress"], label: "Receiving party" },
];

const letterHiddenHeadings = new Set([
  "body",
  "closing",
  "salutation",
  "senderSignature",
]);

/**
 * The label users see for a type, as `getDocumentTypeLabel` worked it out.
 */
export const legacyTypeLabel = (documentType: string) =>
  originalTypeLabels[documentType] ??
  originalBlueprints[documentType]?.name ??
  documentType;

/**
 * Adds the party phone and email fields the renderer used to add on the fly
 * (`withPartyContacts`), straight after the name field of each side.
 */
const withPartyContacts = (fields: readonly LegacyField[]): LegacyField[] => {
  const contacts: LegacyField[] = [];

  for (const side of ["from", "to"] as const) {
    if (!fields.some((field) => field.key === `${side}Name`)) continue;

    for (const [suffix, label] of [
      ["Phone", "phone number"],
      ["Email", "email"],
    ] as const) {
      const key = `${side}${suffix}`;

      if (!fields.some((field) => field.key === key)) {
        contacts.push({
          key,
          label: `${side === "from" ? "Sender" : "Recipient"} ${label}`,
          type: "text",
        });
      }
    }
  }

  return fields.flatMap((field) =>
    field.key === "fromName" || field.key === "toName"
      ? [
          field,
          ...contacts.filter((contact) =>
            contact.key.startsWith(field.key.slice(0, -4)),
          ),
        ]
      : [field],
  );
};

/** The CV list field for a list key, from the frozen `cvListConfigs`. */
const cvListField = (field: LegacyField): FieldDefinition => {
  const config = originalCvLists[field.key];

  return {
    addLabel: config.addLabel,
    defaultItem: config.blankRow,
    itemFields: config.fields.map((item) => ({
      key: item.key,
      label: item.label,
      ...(item.placeholder ? { placeholder: item.placeholder } : {}),
      type: item.type === "textarea" ? "multiline" : item.type,
    })),
    itemLabel: config.title,
    key: field.key,
    label: field.label,
    ...(field.placeholder ? { placeholder: field.placeholder } : {}),
    primaryKey: config.primaryKey,
    type: "list",
  };
};

const convertFields = (template: LegacyTemplate): FieldDefinition[] => {
  const { documentType } = template;
  const isCv = documentType === "cv";
  const used = new Set<Role>();
  const take = (role: Role | undefined) => {
    if (!role || used.has(role)) return undefined;
    used.add(role);
    return role;
  };
  const fields = isCv
    ? [...template.fields]
    : withPartyContacts(template.fields);

  return fields.map((field): FieldDefinition => {
    const base = {
      key: field.key,
      label: field.label,
      ...(field.placeholder ? { placeholder: field.placeholder } : {}),
      ...(originalOptionalFieldKeys.includes(field.key)
        ? {}
        : { required: true }),
    };
    const withRole = (
      definition: FieldDefinition,
      role?: Role,
    ): FieldDefinition => {
      const taken = take(role);
      return taken ? { ...definition, role: taken } : definition;
    };

    if (isCv) {
      if ((originalCvListKeys as readonly string[]).includes(field.key)) {
        return {
          ...cvListField(field),
          ...(base.required ? { required: true } : {}),
        };
      }
      if (field.key === "skillsDisplay") {
        return {
          ...base,
          options: [
            { label: "Bars", value: "" },
            { label: "Plain list", value: "list" },
          ],
          type: "select",
        };
      }
      const role = cvRoles[field.key];
      const type =
        field.type === "textarea"
          ? "multiline"
          : field.key === "email"
            ? "email"
            : field.key === "phone"
              ? "phone"
              : field.type;
      return withRole({ ...base, type } as FieldDefinition, role);
    }

    if (field.key === "items") {
      return tableTypes.has(documentType)
        ? withRole({ ...base, type: "lineItems" }, "items.lines")
        : { ...base, type: "multiline" };
    }
    if (field.key === "senderSignature" || field.key === "recipientSignature") {
      return withRole(
        {
          ...base,
          party: field.key === "senderSignature" ? "sender" : "recipient",
          type: "signature",
        },
        keyRoles[field.key],
      );
    }
    if (moneyKeys.has(field.key)) {
      const role = feeKeys.has(field.key) ? "money.fee" : keyRoles[field.key];
      return withRole({ ...base, type: "money" }, role);
    }
    if (field.key === "fromEmail" || field.key === "toEmail") {
      return withRole({ ...base, type: "email" }, keyRoles[field.key]);
    }
    if (field.key === "fromPhone" || field.key === "toPhone") {
      return withRole({ ...base, type: "phone" }, keyRoles[field.key]);
    }
    if (field.type === "textarea") {
      return { ...base, type: "multiline" };
    }
    if (field.type === "date") {
      const role =
        field.key === (primaryDateKeys[documentType] ?? "date")
          ? "document.date"
          : keyRoles[field.key];
      return withRole({ ...base, type: "date" }, role);
    }
    if (field.type === "number") {
      return { ...base, type: "number" };
    }

    return withRole(
      { ...base, type: "text" },
      numberKeys.has(field.key) ? "document.number" : keyRoles[field.key],
    );
  });
};

/** Adds today's automatic subtotal and total to invoices and quotations. */
const withLegacyCompute = (
  documentType: string,
  fields: FieldDefinition[],
): FieldDefinition[] => {
  if (!tableTypes.has(documentType)) return fields;

  const keys = new Set(fields.map((field) => field.key));

  return fields.map((field) => {
    if (field.type !== "money") return field;
    if (field.key === "subtotal" && keys.has("items")) {
      return { ...field, compute: "sum(items.amount)", overridable: true };
    }
    if (field.key === "total" && keys.has("subtotal") && keys.has("tax")) {
      return { ...field, compute: "subtotal + tax", overridable: true };
    }
    return field;
  });
};

/**
 * Today's `StandardDocument` layout, expressed as blocks: parties, the field
 * grid, then the content sections with the totals after the items, and the
 * signatures last.
 */
const standardLayout = (
  template: LegacyTemplate,
  fieldKeys: ReadonlySet<string>,
  usesTypeName: boolean,
): Layout => {
  const { documentType } = template;
  const isLetter = documentType === "formal-business-letter";
  const totals = new Set(
    billingTypes.has(documentType)
      ? ["amountPaid", "subtotal", "tax", "total"]
      : [],
  );
  const endKeys = new Set([
    "approval",
    "recipientSignature",
    "senderSignature",
    ...(isLetter ? ["closing"] : []),
  ]);
  const fields = template.fields.filter(
    (field) => field.key !== "title" && !partyFieldKeys.has(field.key),
  );
  const metaFields = fields.filter(
    (field) =>
      field.type !== "textarea" &&
      !totals.has(field.key) &&
      !endKeys.has(field.key) &&
      !(isLetter && field.key === "salutation"),
  );
  const bodyFields = fields.filter(
    (field) => field.type === "textarea" && !endKeys.has(field.key),
  );
  const totalFields = fields.filter((field) => totals.has(field.key));
  const rawKeys = new Set(template.fields.map((field) => field.key));
  const name = usesTypeName ? ("typeName" as const) : { text: template.name };

  const fieldBlock = (key: string): BodyBlock => ({
    field: key,
    ...(isLetter && letterHiddenHeadings.has(key)
      ? { heading: "hidden" as const }
      : {}),
    id: `field-${key}`,
    type: "field",
  });
  const totalsBlock: BodyBlock = {
    id: "totals",
    rows: totalFields.map((field) => ({ field: field.key })),
    type: "totals",
  };

  const content: BodyBlock[] = [];

  if (isLetter && fields.some((field) => field.key === "salutation")) {
    content.push(fieldBlock("salutation"));
  }
  for (const field of bodyFields) {
    if (field.key === "items" && tableTypes.has(documentType)) {
      content.push({
        display: "table",
        field: "items",
        id: "items",
        type: "lineItems",
      });
    } else {
      content.push(fieldBlock(field.key));
    }
    if (field.key === "items" && totalFields.length) {
      content.push(totalsBlock);
    }
  }
  if (
    !bodyFields.some((field) => field.key === "items") &&
    totalFields.length
  ) {
    content.push(totalsBlock);
  }
  for (const field of fields) {
    if (endKeys.has(field.key)) content.push(fieldBlock(field.key));
  }

  const columns = partyColumns
    .filter((column) => column.fields.some((key) => rawKeys.has(key)))
    .map((column) => ({
      fields: column.fields.filter((key) => fieldKeys.has(key)),
      label: column.label,
    }));

  return {
    body: [
      ...(columns.length
        ? [{ columns, id: "parties", type: "parties" as const }]
        : []),
      {
        fields: metaFields.map((field) => field.key),
        id: "details",
        type: "fieldGrid",
      },
      ...content,
    ],
    frame: "standard",
    header: {
      eyebrow: name,
      id: "header",
      logo: { align: "end" },
      titleFallback: name,
      ...(rawKeys.has("title") ? { titleField: "title" } : {}),
      type: "header",
    },
  };
};

/** Fields today's `CvDocument` reads whether or not a snapshot declares them. */
const cvFallbackFields: LegacyField[] = [
  { key: "fullName", label: "Full name", type: "text" },
  { key: "jobTitle", label: "Job title", type: "text" },
  { key: "email", label: "Email", type: "text" },
  { key: "phone", label: "Phone", type: "text" },
  { key: "location", label: "Location", type: "text" },
  { key: "website", label: "Website", type: "text" },
  { key: "about", label: "About", type: "textarea" },
  { key: "experience", label: "Experience", type: "textarea" },
  { key: "education", label: "Education", type: "textarea" },
  { key: "skillsDisplay", label: "Skills display", type: "text" },
  { key: "skills", label: "Skills", type: "textarea" },
  { key: "languages", label: "Languages", type: "textarea" },
  { key: "certificates", label: "Certificates", type: "textarea" },
  { key: "additionalTitle", label: "Custom section title", type: "text" },
  { key: "additional", label: "Custom section", type: "textarea" },
];

/** Today's `CvDocument` layout, expressed as blocks. */
const cvLayout = (): Layout => {
  const timeline = (
    key: string,
    heading: string,
    titleKey: string,
    titleFallback: string,
    rest: Partial<Extract<SidebarBlock, { type: "timeline" }>>,
  ): SidebarBlock => ({
    alwaysShow: false,
    field: key,
    heading,
    id: key,
    titleFallback,
    titleKey,
    type: "timeline",
    ...rest,
  });

  return {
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
      {
        field: "languages",
        heading: "Languages",
        id: "languages",
        levelKey: "level",
        nameKey: "name",
        type: "meters",
      },
      timeline("certificates", "Certificates", "name", "Certificate", {
        periodKey: "year",
        subtitleKey: "issuer",
      }),
    ],
    frame: "sidebar",
    header: {
      contactFields: ["email", "phone", "location", "website"],
      id: "profile",
      jobTitleField: "jobTitle",
      jobTitlePlaceholder: "Job title",
      logo: { align: "end" },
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
      timeline("experience", "Experience", "title", "Role", {
        alwaysShow: true,
        descriptionKey: "description",
        emptyText: "Roles you have held.",
        periodKey: "period",
        subtitleKey: "company",
      }),
      timeline("education", "Education", "title", "Qualification", {
        periodKey: "period",
        subtitleKey: "institution",
      }),
      timeline("additional", "Additional", "title", "Entry", {
        descriptionKey: "description",
        headingField: "additionalTitle",
        periodKey: "period",
        subtitleKey: "subtitle",
      }),
    ],
  };
};

/**
 * Where a type sits in type lists: the featured types first, in their
 * fixed order, then the rest by label, as `sortDocumentTypes` ordered them.
 */
const legacySortOrder = (documentType: string) => {
  const featured = originalFeaturedTypes.indexOf(documentType);

  if (featured !== -1) return featured;

  const rest = Object.keys(originalTypeLabels)
    .filter((type) => !originalFeaturedTypes.includes(type))
    .sort((a, b) => legacyTypeLabel(a).localeCompare(legacyTypeLabel(b)));
  const index = rest.indexOf(documentType);

  return index === -1 ? 999 : originalFeaturedTypes.length + index;
};

/**
 * Converts a template, or a document's snapshot, from before the engine
 * into a document type and a template definition that render exactly as it
 * did.
 *
 * The definition reflects the field list it is given, not today's
 * blueprint, so an old document keeps the fields it was made with. Party
 * phone and email fields that the old renderer added on the fly become real
 * fields. Invoices and quotations get today's automatic totals as `compute`.
 * The form is the explicit form today's grouping produced.
 *
 * Pure; it never throws. The result always passes the schema and
 * `validateDefinition` for the 15 original types.
 *
 * @param template - The old field list with its type, name and description.
 * @param sampleValues - Preview values: today's `getSampleValues(type)` for
 * a catalog template, `{}` for a document snapshot.
 *
 * @example
 * const { definition, type } = fromLegacyTemplate(template, getSampleValues(template.documentType));
 */
export const fromLegacyTemplate = (
  template: LegacyTemplate,
  sampleValues: DocumentValues,
): { definition: TemplateDefinition; type: DocumentTypeRecord } => {
  const isCv = template.documentType === "cv";
  const withFallbacks: LegacyTemplate = isCv
    ? {
        ...template,
        fields: [
          ...template.fields,
          ...cvFallbackFields.filter(
            (fallback) =>
              !template.fields.some((field) => field.key === fallback.key),
          ),
        ],
      }
    : template;
  const fields = withLegacyCompute(
    template.documentType,
    convertFields(withFallbacks),
  );
  const fieldKeys = new Set(fields.map((field) => field.key));
  const usesTypeName =
    originalBlueprints[template.documentType]?.name === template.name;
  const facts = typeFacts[template.documentType] ?? {
    category: "agreement",
    icon: "FileTextIcon",
  };

  return {
    definition: {
      fields,
      form: formFromLegacy(fields),
      layout: isCv
        ? cvLayout()
        : standardLayout(template, fieldKeys, usesTypeName),
      sampleValues,
      schemaVersion: 1,
    },
    type: {
      category: facts.category,
      createdAt: 0,
      description:
        originalBlueprints[template.documentType]?.description ??
        template.description,
      icon: facts.icon,
      id: template.documentType,
      name: legacyTypeLabel(template.documentType),
      sortOrder: legacySortOrder(template.documentType),
      status: "active",
      updatedAt: 0,
    },
  };
};
