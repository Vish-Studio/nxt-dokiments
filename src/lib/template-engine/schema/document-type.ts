import { z } from "zod";

import { typeIdPattern } from "../ids";

/**
 * The broad kinds of document. They group the marketplace and decide a few
 * behaviours (the CVs tab shows `personal` documents).
 */
export const documentCategories = [
  "agreement",
  "billing",
  "letter",
  "personal",
  "report",
] as const;

/** One of the {@link documentCategories}. */
export type DocumentCategory = (typeof documentCategories)[number];

/**
 * The Phosphor icons a document type may use. The app maps each name to its
 * component; the core stays free of React.
 */
export const documentTypeIcons = [
  "BriefcaseIcon",
  "BuildingsIcon",
  "CalendarIcon",
  "CertificateIcon",
  "ChartBarIcon",
  "ClipboardTextIcon",
  "CurrencyDollarIcon",
  "EnvelopeSimpleIcon",
  "FilePlusIcon",
  "FileTextIcon",
  "GavelIcon",
  "HandshakeIcon",
  "NotePencilIcon",
  "NotepadIcon",
  "ReceiptIcon",
  "ShieldCheckIcon",
  "ShoppingCartSimpleIcon",
  "TagIcon",
  "TrendUpIcon",
  "TruckIcon",
  "UserRectangleIcon",
  "UsersIcon",
] as const;

/** One of the {@link documentTypeIcons}. */
export type DocumentTypeIcon = (typeof documentTypeIcons)[number];

/** A document type: what a document is, independent of its design. */
export const DocumentTypeRecordSchema = z.object({
  category: z.enum(documentCategories),
  /** Epoch milliseconds. */
  createdAt: z.int().min(0),
  description: z.string().min(1).max(300),
  icon: z.enum(documentTypeIcons),
  id: z.string().regex(typeIdPattern),
  /** The label users see, such as "Invoice". */
  name: z.string().min(1).max(60),
  /** Order in type lists, lowest first. */
  sortOrder: z.int().min(0),
  /**
   * - `draft`: being set up; not shown to users.
   * - `active`: listed, with its published templates.
   * - `retired`: no longer listed; existing documents keep working.
   */
  status: z.enum(["active", "draft", "retired"]),
  /** Epoch milliseconds. */
  updatedAt: z.int().min(0),
});

/** A document type. */
export type DocumentTypeRecord = z.infer<typeof DocumentTypeRecordSchema>;
