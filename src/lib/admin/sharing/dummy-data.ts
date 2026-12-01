import { daysAgo } from "@/lib/admin/sample-data";
import type { ShareActivityStatus } from "@/lib/admin/sharing/share-status";

/**
 * Sample sharing figures for the admin Sharing pages.
 *
 * Shared documents and their recipients belong to the account owner: Dokiments
 * holds them as a processor (Data Protection Act 2017, s.2 and s.31(4)), so the
 * portal never lists them. This file therefore holds totals, plus the status of
 * one share for a support lookup, with no titles, names or emails anywhere.
 *
 * To make it real, write the totals server-side into an aggregate (for example
 * `stats/sharing`, updated when a share changes state) and read that, rather
 * than opening `sharedDocuments` to superadmins. The lookup becomes an
 * `/api/admin/sharing/{id}` route that returns {@link ShareLookup} fields only
 * and writes the lookup to the audit log. See `docs/admin-portal.md`.
 */

/** Sharing totals for the last 30 days. Every count is whole shares or recipients. */
export type SharingOverview = {
  /** Shares created per day, oldest first. `day` is epoch milliseconds within that day. */
  daily: Array<{ count: number; day: number }>;
  /** Signature requests only: how many were sent, opened by a signer, and fully signed. */
  funnel: { opened: number; sent: number; signed: number };
  /** Link problems and housekeeping. */
  health: {
    bounced: number;
    declined: number;
    expiredUnsigned: number;
    remindersSent: number;
    revokedByOwner: number;
  };
  /** Days from sending to the last signature, median across signed requests. */
  medianDaysToSign: number;
  totals: {
    awaiting: number;
    /** Expired unsigned plus declined. */
    expiredOrDeclined: number;
    /** Change in shares against the previous 30 days, as a fraction (0.06 is 6%). */
    sharedChange: number;
    shared: number;
    signed: number;
  };
  /** Per document type, largest first. Counts under 5 are hidden by the view, not here. */
  types: SharingTypeRow[];
};

/** One document type's sharing figures. */
export type SharingTypeRow = {
  /** Median days to sign, or `null` when the type has no signed requests. */
  medianDaysToSign: number | null;
  /** Signature requests of this type. */
  requests: number;
  shares: number;
  /** Signature requests signed by everyone. */
  signed: number;
  type: string;
};

/**
 * What a support lookup may show about one share: its state and dates, never
 * its title, contents, field values, signatures or anyone's email.
 */
export type ShareLookup = {
  /** Whether the owner protected the link with an access code. */
  accessCode: boolean;
  /** Epoch milliseconds the link stops working, or `null` for no expiry. */
  expiresAt: number | null;
  id: string;
  kind: "Signature request" | "View link";
  /** Reminders allowed for the share. */
  maxReminders: number;
  /** The owner's account ID, linking to their user page. */
  ownerUid: string;
  /** Recipients by position ("Recipient 1"), never by email. */
  recipients: ShareLookupRecipient[];
  remindersSent: number;
  /** Epoch milliseconds the share was sent. */
  sentAt: number;
  status: ShareActivityStatus;
  /** The template it was made from ("Classic invoice"), a catalog name, not the document's title. */
  templateName: string;
  /** Events, oldest first, with recipients named by position. */
  timeline: Array<{ at: number; label: string }>;
  /** Document type ("Invoice"). */
  type: string;
};

/** One recipient of a looked-up share, identified only by position. */
export type ShareLookupRecipient = {
  /** Whether the invite email reached the inbox. */
  delivery: "bounced" | "delivered";
  opened: boolean;
  /** 1-based position in the owner's recipient list. */
  position: number;
  role: "Copy" | "Signer";
  status: ShareActivityStatus;
};

const dailyCounts = [
  152, 168, 171, 149, 120, 131, 176, 182, 190, 177, 169, 128, 136, 188, 201,
  196, 184, 173, 139, 142, 197, 214, 241, 226, 208, 151, 160, 219, 232, 226,
];

/** Sample sharing totals for the last 30 days, ending on the sample "today". */
export const getSampleSharingOverview = (): SharingOverview => ({
  daily: dailyCounts.map((count, index) => ({
    count,
    day: daysAgo(dailyCounts.length - 1 - index),
  })),
  funnel: { opened: 3_312, sent: 3_640, signed: 2_772 },
  health: {
    bounced: 37,
    declined: 21,
    expiredUnsigned: 97,
    remindersSent: 1_204,
    revokedByOwner: 19,
  },
  medianDaysToSign: 1.4,
  totals: {
    awaiting: 642,
    expiredOrDeclined: 118,
    sharedChange: 0.06,
    shared: 5_310,
    signed: 2_772,
  },
  types: [
    {
      medianDaysToSign: 0.9,
      requests: 1_102,
      shares: 1_946,
      signed: 904,
      type: "Invoice",
    },
    {
      medianDaysToSign: 1.6,
      requests: 864,
      shares: 1_210,
      signed: 613,
      type: "Quotation",
    },
    {
      medianDaysToSign: 2.3,
      requests: 842,
      shares: 842,
      signed: 623,
      type: "Contract",
    },
    {
      medianDaysToSign: 0.5,
      requests: 96,
      shares: 611,
      signed: 86,
      type: "Receipt",
    },
    {
      medianDaysToSign: 1.1,
      requests: 388,
      shares: 388,
      signed: 307,
      type: "NDA",
    },
    {
      medianDaysToSign: 2.8,
      requests: 309,
      shares: 344,
      signed: 210,
      type: "Scope of Work",
    },
    {
      medianDaysToSign: null,
      requests: 0,
      shares: 3,
      signed: 0,
      type: "Meeting Notes",
    },
  ],
});

const lookups: ShareLookup[] = [
  {
    accessCode: true,
    expiresAt: daysAgo(-7),
    id: "sh_41Rk9PzQ",
    kind: "Signature request",
    maxReminders: 3,
    ownerUid: "u_8fK2qL9xTz",
    recipients: [
      {
        delivery: "delivered",
        opened: true,
        position: 1,
        role: "Signer",
        status: "awaiting",
      },
      {
        delivery: "delivered",
        opened: true,
        position: 2,
        role: "Copy",
        status: "received",
      },
    ],
    remindersSent: 1,
    sentAt: daysAgo(0, 1),
    status: "awaiting",
    templateName: "Classic invoice",
    timeline: [
      {
        at: daysAgo(0, 1.25),
        label: "Created from the Classic invoice template",
      },
      { at: daysAgo(0, 1), label: "Signature request sent to 2 recipients" },
      { at: daysAgo(0, 0.6), label: "Opened by recipient 1" },
      { at: daysAgo(0, 0.2), label: "Reminder sent automatically" },
    ],
    type: "Invoice",
  },
  {
    accessCode: false,
    expiresAt: daysAgo(-1),
    id: "sh_Vb5Rk1Yo",
    kind: "Signature request",
    maxReminders: 3,
    ownerUid: "u_3hS7pQ2mLa",
    recipients: [
      {
        delivery: "bounced",
        opened: false,
        position: 1,
        role: "Signer",
        status: "awaiting",
      },
    ],
    remindersSent: 2,
    sentAt: daysAgo(4),
    status: "awaiting",
    templateName: "Mutual NDA",
    timeline: [
      { at: daysAgo(4), label: "Signature request sent" },
      { at: daysAgo(4), label: "Invite email to recipient 1 bounced" },
      { at: daysAgo(2), label: "Reminder sent automatically" },
    ],
    type: "NDA",
  },
];

/** A share ID that has a sample lookup, for stories and the empty form's hint. */
export const SAMPLE_SHARE_ID = lookups[0].id;

/**
 * The support view of one share, by the ID its owner gave.
 *
 * @returns The lookup, or `undefined` when no share has that ID (the page shows a 404).
 */
export const getSampleShareLookup = (id: string): ShareLookup | undefined =>
  lookups.find((lookup) => lookup.id === id);
