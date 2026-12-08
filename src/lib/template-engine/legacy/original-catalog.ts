/**
 * A frozen copy of the catalog data the legacy converters need, taken from
 * the modules that defined the catalog before the engine:
 * `src/lib/market-place/documents.ts` (names, descriptions),
 * `document-labels.ts` (labels, featured order), `cv-lists.ts` (list
 * settings), `styles.ts` (styles), `form-sections.ts` (form grouping) and
 * `src/lib/documents/empty-fields.ts` (optional fields).
 *
 * The core may not import app code, and those modules will be deleted once
 * every document renders through the engine, so the converters read this
 * copy instead. A test outside the core compares it with the originals for
 * as long as they exist.
 */

/** The original name and description of each document type's blueprint. */
export const originalBlueprints: Record<
  string,
  { description: string; name: string }
> = {
  "change-order": {
    "description":
      "A scope amendment documenting approved changes, impact, cost, timeline, and authorization.",
    "name": "Change Order",
  },
  "contract-addendum": {
    "description":
      "A contract addendum for updating terms without replacing the original agreement.",
    "name": "Contract Addendum",
  },
  "formal-business-letter": {
    "description":
      "A formal business letter for notices, requests, policy updates, and official correspondence.",
    "name": "Formal Business Letter",
  },
  "letter-of-intent": {
    "description":
      "A letter of intent capturing deal direction, intent, proposed terms, timeline, and next steps.",
    "name": "Letter of Intent",
  },
  "meeting-minutes-action-brief": {
    "description":
      "Meeting minutes and action brief with attendees, decisions, action owners, and deadlines.",
    "name": "Meeting Minutes & Action Brief",
  },
  "project-status-report": {
    "description":
      "A status report summarizing progress, milestones, blockers, risks, budget, and next actions.",
    "name": "Project Status Report",
  },
  "purchase-order": {
    "description":
      "A purchase order for vendor, buyer, itemized goods or services, totals, approvals, and delivery.",
    "name": "Purchase Order",
  },
  "statement-of-work": {
    "description":
      "A statement of work defining project scope, deliverables, assumptions, timeline, and acceptance.",
    "name": "Statement of Work",
  },
  "contract": {
    "description":
      "A client service agreement covering scope, fees, terms, responsibilities, and signatures.",
    "name": "Client Service Agreement",
  },
  "cv": {
    "description":
      "A one-page curriculum vitae with a short bio, experience, education, skills, languages, and certificates.",
    "name": "Curriculum Vitae",
  },
  "invoice": {
    "description":
      "A standard billing sheet with seller, client, line items, due date, totals, and payment notes.",
    "name": "Standard Invoice",
  },
  "nda": {
    "description":
      "A non-disclosure agreement for protecting confidential information between parties.",
    "name": "Non-Disclosure Agreement",
  },
  "proposal": {
    "description":
      "A business or project pitch with goals, approach, deliverables, timeline, and pricing.",
    "name": "Business Proposal",
  },
  "quotation": {
    "description":
      "A price estimate with itemized costs, assumptions, validity date, and acceptance details.",
    "name": "Price Quotation",
  },
  "receipt": {
    "description":
      "A proof of payment for recording payer, payee, payment method, reference, and received amount.",
    "name": "Payment Receipt",
  },
};

/** The label users see for each document type. */
export const originalTypeLabels: Record<string, string> = {
  "change-order": "Change Request",
  "contract": "Contract",
  "cv": "CV",
  "contract-addendum": "Contract Update",
  "formal-business-letter": "Business Letter",
  "invoice": "Invoice",
  "letter-of-intent": "Letter of Intent",
  "meeting-minutes-action-brief": "Meeting Notes",
  "nda": "NDA",
  "project-status-report": "Status Report",
  "proposal": "Proposal",
  "purchase-order": "Purchase Order",
  "quotation": "Quotation",
  "receipt": "Receipt",
  "statement-of-work": "Scope of Work",
};

/** The types listed first, in this order, before the rest by label. */
export const originalFeaturedTypes: readonly string[] = [
  "invoice",
  "quotation",
  "cv",
  "nda",
  "contract",
  "statement-of-work",
];

/** One CV list's settings, as `cvListConfigs` held them. */
export type OriginalCvListConfig = {
  addLabel: string;
  blankRow: Record<string, string>;
  fields: {
    key: string;
    label: string;
    placeholder?: string;
    type: "level" | "text" | "textarea";
  }[];
  isOptional: boolean;
  primaryKey: string;
  title: string;
};

/** The CV list fields, keyed by field key, in their section order. */
export const originalCvLists: Record<string, OriginalCvListConfig> = {
  "additional": {
    "addLabel": "Add entry",
    "blankRow": {
      "description": "",
      "period": "",
      "subtitle": "",
      "title": "",
    },
    "fields": [
      {
        "key": "title",
        "label": "Title",
        "type": "text",
      },
      {
        "key": "subtitle",
        "label": "Details",
        "placeholder": "e.g. organisation or publisher",
        "type": "text",
      },
      {
        "key": "period",
        "label": "Period",
        "placeholder": "e.g. 2019 - Present",
        "type": "text",
      },
      {
        "key": "description",
        "label": "Description",
        "type": "textarea",
      },
    ],
    "isOptional": true,
    "primaryKey": "title",
    "title": "Custom section",
  },
  "certificates": {
    "addLabel": "Add certificate",
    "blankRow": {
      "issuer": "",
      "name": "",
      "year": "",
    },
    "fields": [
      {
        "key": "name",
        "label": "Certificate",
        "type": "text",
      },
      {
        "key": "issuer",
        "label": "Issuer",
        "type": "text",
      },
      {
        "key": "year",
        "label": "Year",
        "placeholder": "e.g. 2024",
        "type": "text",
      },
    ],
    "isOptional": true,
    "primaryKey": "name",
    "title": "Certificates",
  },
  "education": {
    "addLabel": "Add education",
    "blankRow": {
      "description": "",
      "institution": "",
      "period": "",
      "title": "",
    },
    "fields": [
      {
        "key": "title",
        "label": "Qualification",
        "type": "text",
      },
      {
        "key": "institution",
        "label": "Institution",
        "type": "text",
      },
      {
        "key": "period",
        "label": "Period",
        "placeholder": "e.g. 2016 - 2019",
        "type": "text",
      },
    ],
    "isOptional": true,
    "primaryKey": "title",
    "title": "Education",
  },
  "experience": {
    "addLabel": "Add experience",
    "blankRow": {
      "company": "",
      "description": "",
      "period": "",
      "title": "",
    },
    "fields": [
      {
        "key": "title",
        "label": "Role",
        "type": "text",
      },
      {
        "key": "company",
        "label": "Company",
        "type": "text",
      },
      {
        "key": "period",
        "label": "Period",
        "placeholder": "e.g. 2021 - 2022",
        "type": "text",
      },
      {
        "key": "description",
        "label": "Description",
        "type": "textarea",
      },
    ],
    "isOptional": false,
    "primaryKey": "title",
    "title": "Experience",
  },
  "languages": {
    "addLabel": "Add language",
    "blankRow": {
      "level": "70",
      "name": "",
    },
    "fields": [
      {
        "key": "name",
        "label": "Language",
        "type": "text",
      },
      {
        "key": "level",
        "label": "Proficiency",
        "type": "level",
      },
    ],
    "isOptional": true,
    "primaryKey": "name",
    "title": "Languages",
  },
  "skills": {
    "addLabel": "Add skill",
    "blankRow": {
      "level": "70",
      "name": "",
    },
    "fields": [
      {
        "key": "name",
        "label": "Skill",
        "type": "text",
      },
      {
        "key": "level",
        "label": "Level",
        "type": "level",
      },
    ],
    "isOptional": true,
    "primaryKey": "name",
    "title": "Skills",
  },
};

/** The CV list keys in section order. */
export const originalCvListKeys = [
  "experience",
  "education",
  "skills",
  "languages",
  "certificates",
  "additional",
] as const;

/** The four original styles. */
export const originalStyles: {
  description: string;
  id: string;
  name: string;
  tier: "free" | "gold" | "silver";
}[] = [
  {
    "description": "Clean, traditional layout with clearly separated sections.",
    "id": "classic",
    "name": "Classic designs",
    "tier": "free",
  },
  {
    "description":
      "Bold headers and accent blocks for a confident, branded look.",
    "id": "modern",
    "name": "Modern",
    "tier": "silver",
  },
  {
    "description":
      "High-contrast cards, assertive borders, and bold section treatments.",
    "id": "brutalist",
    "name": "Brutalist designs",
    "tier": "gold",
  },
  {
    "description": "Spacious, understated typography for a premium feel.",
    "id": "minimalist",
    "name": "Minimalist designs",
    "tier": "gold",
  },
];

/** Fields that never trigger the "not filled in" warning. */
export const originalOptionalFieldKeys: readonly string[] = [
  "title",
  "fromPhone",
  "fromEmail",
  "toPhone",
  "toEmail",
  "toBrn",
  "recipientSignature",
];

/** Party keys per side, in the order the form lists them. */
export const originalPartyKeys = {
  from: [
    "fromName",
    "fromPhone",
    "fromEmail",
    "fromAddress",
    "fromBrn",
    "partyOne",
    "partyOneAddress",
  ],
  to: [
    "toName",
    "toPhone",
    "toEmail",
    "toAddress",
    "toBrn",
    "partyTwo",
    "partyTwoAddress",
  ],
} as const;

/** Form labels for the client block when its section is "Client details". */
export const originalClientFieldLabels: Record<string, string> = {
  toAddress: "Address",
  toBrn: "BRN (optional)",
  toEmail: "Email",
  toName: "Client name",
  toPhone: "Phone number",
};

/** Keys the form puts under "Amounts". */
export const originalPaymentKeys: readonly string[] = [
  "subtotal",
  "tax",
  "total",
  "fee",
  "price",
  "projectFee",
  "additionalFee",
  "amountPaid",
  "paymentMethod",
  "paymentTerms",
  "paymentInstructions",
];

/** Keys, besides dates and `*Number`, the form puts under "Document details". */
export const originalDetailKeys: readonly string[] = [
  "title",
  "subject",
  "reference",
  "originalAgreement",
  "reportingPeriod",
  "facilitator",
];

/** CV keys the form puts under "Personal details". */
export const originalCvPersonalKeys: readonly string[] = [
  "fullName",
  "jobTitle",
  "email",
  "phone",
  "location",
  "website",
];
