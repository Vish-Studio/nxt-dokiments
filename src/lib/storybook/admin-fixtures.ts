import type {
  AdminAccountCounts,
  AdminAuditEntry,
  AdminSystemStatus,
  AdminUserAccount,
  NewsletterSubscriber,
} from "@/types/admin";
import type { InvoiceRecord } from "@/lib/admin/invoices/subscriber-billing";
import {
  createInvoiceRun,
  type InvoiceRun,
} from "@/lib/admin/invoices/subscriber-invoice";
import { writeLineItems } from "@/lib/market-place/line-items";
import type { FeedbackEntry } from "@/types/feedback";

/**
 * Fixtures for the admin portal stories: what the `/api/admin` routes would
 * return for a small workspace. Dates are relative to now so the "this week"
 * and "last 12 weeks" numbers always have something to show.
 */

const DAY = 86_400_000;
const now = Date.now();

const account = (overrides: Partial<AdminUserAccount>): AdminUserAccount => ({
  createdAt: now - DAY,
  displayName: "Maya Laurent",
  email: "maya@laurent.test",
  provider: "password",
  role: "free",
  uid: "u_maya",
  updatedAt: now - DAY,
  ...overrides,
});

export const adminStoryAccounts: AdminUserAccount[] = [
  account({
    companyName: "Laurent Studio",
    createdAt: now - 2 * DAY,
    displayName: "Maya Laurent",
    email: "maya@laurent.test",
    role: "silver",
    uid: "u_8fK2qL9xTz",
  }),
  account({
    createdAt: now - 4 * DAY,
    displayName: "Daniel Okafor",
    email: "daniel@okafor.test",
    provider: "google",
    uid: "u_3hPq7Wn1Ab",
  }),
  account({
    companyName: "Brandt Legal",
    createdAt: now - 20 * DAY,
    displayName: "Sofia Brandt",
    email: "sofia@brandt.test",
    role: "gold",
    uid: "u_Z91mKd02Ru",
  }),
  account({
    createdAt: now - 33 * DAY,
    displayName: "Priya Nair",
    email: "priya@nair.test",
    role: "silver",
    uid: "u_Qe4Vb7Hs3N",
  }),
  account({
    createdAt: now - 41 * DAY,
    displayName: "Lucas Moreau",
    email: "lucas@moreau.test",
    provider: "google",
    uid: "u_Bn8Cx1Kd7M",
  }),
  account({
    createdAt: now - 55 * DAY,
    displayName: "Hana Sato",
    email: "hana@sato.test",
    role: "gold",
    uid: "u_Yt6Rf3Jk0P",
  }),
  account({
    createdAt: now - 62 * DAY,
    displayName: "Tomás Rivera",
    email: "tomas@rivera.test",
    uid: "u_Mv2Gh9Ls4E",
  }),
  account({
    createdAt: now - 70 * DAY,
    displayName: "Elena Petrova",
    email: "elena@petrova.test",
    uid: "u_Lp0Xc8NeQ1",
  }),
  account({
    createdAt: now - 76 * DAY,
    displayName: "Jonas Weber",
    email: "jonas@weber.test",
    role: "special",
    uid: "u_Jw4Rt7Yh2K",
  }),
  account({
    createdAt: null,
    displayName: "Anthony Alverizko",
    email: "anthony@dokiments.test",
    role: "superadmin",
    uid: "u_admin_anthony",
  }),
];

/** Account totals as `GET /api/admin/account-counts` returns them, matching the story accounts. */
export const adminStoryAccountCounts: AdminAccountCounts = {
  asOf: Date.UTC(2026, 10, 28, 9, 40),
  byRole: { free: 4, gold: 2, silver: 2, special: 1, superadmin: 1 },
  newThisWeek: 2,
  paid: 4,
  signups: [2, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 2].map((count, index) => ({
    count,
    weekStart: Date.UTC(2026, 10, 28, 9, 40) - (12 - index) * 7 * 86_400_000,
  })),
  total: 10,
};

const ADMIN_STORY_NOW = Date.UTC(2026, 10, 28, 9, 40);

/** Recent admin actions as `GET /api/admin/audit` returns them, newest first. */
export const adminStoryAuditEntries: AdminAuditEntry[] = [
  {
    action: "Viewed accounts",
    adminName: "Anthony Alverizko",
    adminUid: "u_admin_anthony",
    area: "Users",
    at: ADMIN_STORY_NOW - 30 * 60_000,
    id: "a3",
    isDestructive: false,
    method: "GET",
    target: "All",
  },
  {
    action: "Sent invoice run",
    adminName: "Anthony Alverizko",
    adminUid: "u_admin_anthony",
    area: "Invoices",
    at: ADMIN_STORY_NOW - 3_600_000,
    id: "a2",
    isDestructive: false,
    method: "POST",
    target: "run_nov",
  },
  {
    action: "Deleted account",
    adminName: "Rina Kowalski",
    adminUid: "u_admin_rina",
    area: "Users",
    at: ADMIN_STORY_NOW - 86_400_000,
    id: "a1",
    isDestructive: true,
    method: "DELETE",
    target: "u_old",
  },
];

export const adminStoryFeedback: FeedbackEntry[] = [
  {
    createdAt: now - 2 * 3_600_000,
    displayName: "Daniel Okafor",
    email: "daniel@okafor.test",
    id: "feedback_1",
    message:
      "When an invoice has more than 14 items the last row is cut off in the PDF. It shows fine in the editor.",
    path: "/my-documents",
    type: "problem",
    uid: "u_3hPq7Wn1Ab",
  },
  {
    createdAt: now - 5 * 3_600_000,
    displayName: "Priya Nair",
    email: "priya@nair.test",
    id: "feedback_2",
    message:
      "I fill in the same VAT number for three clients every month. A field on the client card would save me a lot of copying.",
    path: "/my-clients",
    type: "feedback",
    uid: "u_Qe4Vb7Hs3N",
  },
  {
    createdAt: now - DAY,
    displayName: "Maya Laurent",
    email: "maya@laurent.test",
    id: "feedback_3",
    message: "The new CV style looks great. Two compliments on it already.",
    path: "/marketplace",
    type: "feedback",
    uid: "u_8fK2qL9xTz",
  },
];

export const adminStorySubscribers: NewsletterSubscriber[] = [
  {
    createdAt: now - 3_600_000,
    email: "jo@harbour.test",
    id: "n1",
    status: "subscribed",
  },
  {
    createdAt: now - 2 * DAY,
    email: "maya@laurent.test",
    id: "n2",
    status: "subscribed",
  },
  {
    createdAt: now - 12 * DAY,
    email: "kai@studio.test",
    id: "n3",
    status: "subscribed",
  },
  {
    createdAt: now - 45 * DAY,
    email: "priya@nair.test",
    id: "n4",
    status: "subscribed",
  },
];

export const adminStorySystem: AdminSystemStatus = {
  administrators: adminStoryAccounts.filter(
    (item) => item.role === "superadmin",
  ),
  checks: [
    { isHealthy: true, label: "Firebase" },
    { isHealthy: true, label: "Session secret" },
    {
      hint: "Set RESEND_API_KEY and EMAIL_FROM.",
      isHealthy: false,
      label: "Email provider",
    },
    { isHealthy: true, label: "Google sign-in" },
    { isHealthy: true, label: "Site address" },
  ],
  flags: [
    {
      description: "Share documents by link and collect signatures.",
      envKey: "NEXT_PUBLIC_DOCUMENT_SHARING_ENABLED",
      isOn: true,
      label: "Document sharing",
    },
    {
      description: "Ask for permission and send push notifications.",
      envKey: "NEXT_PUBLIC_PUSH_NOTIFICATIONS_ENABLED",
      isOn: false,
      label: "Push notifications",
    },
    {
      description:
        "Every template is free for every plan, for the public launch.",
      envKey: "NEXT_PUBLIC_DISABLE_TIER_LOCKS",
      isOn: true,
      label: "Launch unlock",
    },
  ],
  version: "1.4.0",
};

/** What `GET /api/admin/invoices` returns: a monthly run, a scheduled one-off and a draft. */
export const adminStoryInvoiceRuns: InvoiceRun[] = [
  {
    ...createInvoiceRun(now - 40 * DAY),
    id: "run_monthly",
    lastIssueDay: "2026-11-01",
    lastSentAt: now - 30 * DAY,
    name: "Monthly subscriptions",
    sentCount: 188,
    startsOn: "2026-09-01",
    state: "published",
    values: {
      ...createInvoiceRun().values,
      items: writeLineItems([
        { description: "Priority support", price: "5", quantity: "1" },
      ]),
      tax: "15%",
    },
  },
  {
    ...createInvoiceRun(now - 2 * DAY),
    audience: "gold",
    id: "run_gold_year_end",
    name: "Gold: year-end statement",
    numberPrefix: "GLD-",
    schedule: "once",
    startsOn: "2099-12-31",
    state: "published",
    templateId: "modern-invoice",
  },
  {
    ...createInvoiceRun(now - 4 * 3_600_000),
    audience: "silver",
    id: "run_silver_catch_up",
    name: "Silver: missed November invoices",
    schedule: "now",
  },
];

/** The 1st of the month `offset` months from now, as `YYYY-MM-DD`. */
const firstOfMonth = (offset: number) => {
  const date = new Date(now);
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
};

const invoice = (
  uid: string,
  offset: number,
  overrides: Partial<InvoiceRecord> = {},
): InvoiceRecord => {
  const issueDay = firstOfMonth(offset);
  const gold = uid === "u_Z91mKd02Ru" || uid === "u_Yt6Rf3Jk0P";

  return {
    amount: gold ? "$39.10" : "$19.55",
    invoiceNumber: `DOK-${issueDay.slice(0, 4)}${issueDay.slice(5, 7)}-${uid.slice(2, 10).toUpperCase()}`,
    issueDay,
    paidAt: null,
    paidBy: "",
    paymentNote: "",
    plan: gold ? "gold" : "silver",
    runId: "run_monthly",
    settledAt: now + offset * 30 * DAY,
    status: "sent",
    uid,
    ...overrides,
  };
};

/**
 * What `GET /api/admin/invoices/history` returns: three months of the monthly
 * run, newest first: paid and unpaid ones, one failed this month, one
 * undeliverable and one from before the plan and amount were stored.
 */
export const adminStoryInvoiceRecords: InvoiceRecord[] = [
  invoice("u_Qe4Vb7Hs3N", 0),
  invoice("u_Z91mKd02Ru", 0, { status: "failed" }),
  invoice("u_8fK2qL9xTz", -1),
  invoice("u_Qe4Vb7Hs3N", -1, {
    paidAt: now - 20 * DAY,
    paidBy: "u_admin_anthony",
    paymentNote: "MCB transfer 4471",
  }),
  invoice("u_Yt6Rf3Jk0P", -1, { status: "undeliverable" }),
  invoice("u_Z91mKd02Ru", -1, {
    paidAt: now - 25 * DAY,
    paidBy: "u_admin_anthony",
    paymentNote: "Cash, receipt 112",
  }),
  invoice("u_8fK2qL9xTz", -2, {
    paidAt: now - 50 * DAY,
    paidBy: "u_admin_anthony",
    paymentNote: "",
  }),
  invoice("u_8fK2qL9xTz", -3, { amount: "", plan: "" }),
];
