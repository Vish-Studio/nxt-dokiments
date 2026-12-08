import "server-only";

import { z } from "zod";

import {
  invoiceAudiences,
  invoiceScheduleKinds,
  invoiceTemplates,
} from "@/lib/admin/invoices/subscriber-invoice";

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Most keys an invoice template declares, with room to spare. */
const MAX_VALUE_KEYS = 60;

/** Longest single field value; the line items field holds JSON for every row. */
const MAX_VALUE_LENGTH = 8_000;

/**
 * The body of `POST /api/admin/invoices` and `PUT /api/admin/invoices/[id]`:
 * a run as the editor saves it.
 *
 * Only what a superadmin may set. `id`, `lastIssueDay`, `lastSentAt`,
 * `sentCount` and `updatedAt` are the server's, so a client can never rewind a
 * run's send history; the route also refuses a schedule-kind change after a send.
 */
export const SaveInvoiceRunSchema = z.object({
  audience: z.enum(invoiceAudiences),
  dayOfMonth: z.number().int().min(1).max(28),
  dueInDays: z.number().int().min(0).max(90),
  name: z.string().trim().min(1).max(60),
  numberPrefix: z.string().regex(/^[A-Za-z0-9-]{1,10}$/),
  schedule: z.enum(invoiceScheduleKinds),
  startsOn: z.union([z.literal(""), z.string().regex(DAY_KEY)]),
  state: z.enum(["draft", "published"]),
  templateId: z
    .string()
    .refine((id) => invoiceTemplates.some((template) => template.id === id), {
      message: "Unknown invoice template.",
    }),
  values: z
    .record(z.string().max(64), z.string().max(MAX_VALUE_LENGTH))
    .refine((values) => Object.keys(values).length <= MAX_VALUE_KEYS, {
      message: "Too many invoice fields.",
    }),
});

/** A run as the editor saves it. */
export type SaveInvoiceRunInput = z.infer<typeof SaveInvoiceRunSchema>;
