import { formatDayKey, type ScheduleStatus } from "@/lib/admin/schedule";
import { marketplaceTemplates } from "@/lib/market-place";
import {
  computeTotal,
  type LineItem,
  readLineItems,
  sumLineItems,
  writeLineItems,
} from "@/lib/market-place/line-items";
import { clientPrefillValues } from "@/lib/market-place/prefill";
import type { AdminUserAccount } from "@/types/admin";
import type { UserRole } from "@/types/auth";
import type { Client } from "@/types/client";
import type { MarketplaceTemplate } from "@/types/template";

/**
 * Invoices Dokiments sends its own monthly subscribers, built from the
 * marketplace's invoice templates and filled the way the editor fills a
 * document.
 *
 * A run holds the invoice as a superadmin filled it in with `TemplateForm` (the
 * app's own document form): sender, extra line items, tax, payment
 * instructions. Each subscriber's copy then gets their own recipient fields
 * (through the editor's `clientPrefillValues`), number, dates, plan line and
 * totals (see {@link perSubscriberKeys}).
 *
 * Shared by the admin pages and the server sender, so it stays free of
 * server-only imports. Dokiments is the controller for its own customers'
 * billing (DPA 2017 s.28(1)(b)(i), performance of a contract).
 */

/** Plans billed monthly, and what each costs in USD. Matches `subscription-plans.tsx`. */
export const monthlyPlanPrices: Partial<Record<UserRole, number>> = {
  gold: 29,
  silver: 12,
};

const planLabels: Partial<Record<UserRole, string>> = {
  gold: "Gold",
  silver: "Silver",
};

/**
 * Invoice fields that differ for every subscriber, so the run editor shows
 * them as "filled for each subscriber" instead of inputs.
 */
export const perSubscriberKeys = [
  "date",
  "dueDate",
  "invoiceNumber",
  "subtotal",
  "toAddress",
  "toBrn",
  "toEmail",
  "toName",
  "toPhone",
  "total",
] as const;

/**
 * Who an invoice run goes to.
 * - `all`: every monthly subscriber (Silver and Gold).
 * - `silver`, `gold`: one plan only.
 */
export type InvoiceAudience = "all" | "gold" | "silver";

export const invoiceAudiences = ["all", "silver", "gold"] as const;

/** Words for each audience. */
export const invoiceAudienceLabels: Record<InvoiceAudience, string> = {
  all: "All monthly subscribers",
  gold: "Gold only",
  silver: "Silver only",
};

/**
 * When a run sends.
 * - `now`: once, when a superadmin presses Send.
 * - `once`: once, on `startsOn`, by the daily scheduled send.
 * - `monthly`: every month on `dayOfMonth`, from `startsOn`, by the daily send.
 */
export type InvoiceScheduleKind = "monthly" | "now" | "once";

export const invoiceScheduleKinds = ["monthly", "once", "now"] as const;

/** Who issues the invoices: Dokiments' own billing details. */
export type InvoiceIssuer = {
  address: string;
  companyName: string;
  email: string;
  phone: string;
};

/**
 * The sender a new run starts with. Placeholders: a superadmin replaces them
 * in the run editor's From section (or here, once) with the registered details.
 */
export const defaultInvoiceIssuer: InvoiceIssuer = {
  address: "Dokiments Ltd, Ebène, Mauritius",
  companyName: "Dokiments",
  email: "billing@dokiments.com",
  phone: "",
};

/** One invoice run: a filled-in invoice, an audience and a schedule. */
export type InvoiceRun = {
  audience: InvoiceAudience;
  /** Day of the month a monthly run sends, 1 to 28 so every month has it. */
  dayOfMonth: number;
  /** Days between the issue date and the due date. */
  dueInDays: number;
  /** Firestore document ID. */
  id: string;
  /** Issue day (`YYYY-MM-DD`) of the last send, or `""` before the first. */
  lastIssueDay: string;
  /** Epoch milliseconds of the last send, or `null` before the first. */
  lastSentAt: number | null;
  /** A short name for the admin list ("Monthly subscriptions"). */
  name: string;
  /** Start of every invoice number, before the period and reference ("DOK-"). */
  numberPrefix: string;
  schedule: InvoiceScheduleKind;
  /** Invoices sent so far, across every send. */
  sentCount: number;
  /** First (or only) send day, `YYYY-MM-DD`; unused for `now`. */
  startsOn: string;
  state: "draft" | "published";
  /** Marketplace invoice template ID ("classic-invoice"). */
  templateId: string;
  /** Epoch milliseconds of the last save. */
  updatedAt: number;
  /**
   * The invoice as filled in with `TemplateForm`: sender, extra line items,
   * tax, payment instructions. {@link perSubscriberKeys} are ignored here.
   */
  values: Record<string, string>;
};

/** One problem with a run, keyed by the field it belongs to. */
export type InvoiceRunErrors = Partial<
  Record<
    | "dayOfMonth"
    | "dueInDays"
    | "fromName"
    | "name"
    | "numberPrefix"
    | "recipients"
    | "startsOn"
    | "templateId",
    string
  >
>;

/** Every marketplace template that is an invoice, one per style. */
export const invoiceTemplates: MarketplaceTemplate[] =
  marketplaceTemplates.filter(
    (template) => template.documentType === "invoice",
  );

/** A short name for an invoice template by its style ("Classic invoice"). */
export const invoiceTemplateLabel = (template: MarketplaceTemplate): string =>
  `${template.style.id.charAt(0).toUpperCase()}${template.style.id.slice(1)} invoice`;

/** Accounts on a monthly plan that a run's audience covers, by name. */
export const listInvoiceRecipients = (
  accounts: readonly AdminUserAccount[],
  audience: InvoiceAudience,
): AdminUserAccount[] =>
  accounts
    .filter((account) =>
      audience === "all"
        ? monthlyPlanPrices[account.role] !== undefined
        : account.role === audience,
    )
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

/**
 * Where a run stands: drafts and future runs wait, a sent one-off has ended,
 * and a monthly run stays live while it keeps sending.
 */
export const getInvoiceRunStatus = (
  run: InvoiceRun,
  today: string,
): ScheduleStatus => {
  if (run.state === "draft") return "draft";
  if (run.schedule === "monthly")
    return run.startsOn > today ? "scheduled" : "live";
  if (run.lastSentAt !== null) return "ended";

  return run.schedule === "once" && run.startsOn > today ? "scheduled" : "live";
};

/** Words for a run's status, in billing terms. */
export const invoiceRunStatusLabels: Record<ScheduleStatus, string> = {
  draft: "Draft",
  ended: "Sent",
  live: "Repeating",
  scheduled: "Scheduled",
};

const pad = (value: number) => String(value).padStart(2, "0");

const toKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const monthDay = (day: string, monthOffset: number, dayOfMonth: number) => {
  const [year, month] = day.split("-").map(Number);

  return toKey(new Date(year, month - 1 + monthOffset, dayOfMonth));
};

/** `issueDay` plus `days`, as a `YYYY-MM-DD` key. */
const addDays = (issueDay: string, days: number) => {
  const date = new Date(`${issueDay}T00:00:00`);
  date.setDate(date.getDate() + days);

  return toKey(date);
};

/**
 * The next send days of a run, earliest first, from today on.
 *
 * @param count - How many to list (monthly runs only; others have one).
 *
 * @example
 * nextSendDays({ ...run, schedule: "monthly", dayOfMonth: 1, startsOn: "2026-12-01" }, "2026-12-05", 2);
 * // ["2027-01-01", "2027-02-01"]
 */
export const nextSendDays = (
  run: InvoiceRun,
  today: string,
  count = 3,
): string[] => {
  if (run.schedule === "now") return run.lastSentAt === null ? [today] : [];
  if (run.schedule === "once")
    return run.lastSentAt === null && run.startsOn ? [run.startsOn] : [];
  if (!run.startsOn) return [];

  const days: string[] = [];
  let offset = 0;

  while (days.length < count && offset < count + 24) {
    const day = monthDay(run.startsOn, offset, run.dayOfMonth);
    if (day >= run.startsOn && day >= today && day > run.lastIssueDay)
      days.push(day);
    offset += 1;
  }

  return days;
};

/**
 * The issue day the daily scheduled send owes for a run today, or `null`.
 *
 * Catches up: a monthly run whose day passed while the job was down still
 * sends for that month (once), and a one-off whose day has passed sends
 * late rather than never. Draft and `now` runs are never due here.
 *
 * @example
 * dueIssueDay({ ...run, schedule: "monthly", dayOfMonth: 1, startsOn: "2026-09-01", lastIssueDay: "2026-11-01", state: "published" }, "2026-12-03");
 * // "2026-12-01"
 */
export const dueIssueDay = (run: InvoiceRun, today: string): string | null => {
  if (run.state !== "published" || run.schedule === "now" || !run.startsOn)
    return null;

  if (run.schedule === "once") {
    return run.startsOn <= today && !run.lastIssueDay ? run.startsOn : null;
  }

  const thisMonth = monthDay(today, 0, run.dayOfMonth);
  const latest =
    thisMonth <= today ? thisMonth : monthDay(today, -1, run.dayOfMonth);

  // Months, not days: a run that sent on the 1st and then moved to the 15th
  // must not bill that month again on the 15th.
  if (
    latest < run.startsOn ||
    latest.slice(0, 7) <= run.lastIssueDay.slice(0, 7)
  )
    return null;

  return latest;
};

/** "On 01/01/27", "Every month on the 1st, from 01/12/26" or "As soon as you send it". */
export const describeInvoiceSchedule = (run: InvoiceRun): string => {
  if (run.schedule === "now") return "As soon as you send it";
  if (!run.startsOn) return "Pick a start day";
  if (run.schedule === "once") return `On ${formatDayKey(run.startsOn)}`;

  const suffix =
    run.dayOfMonth === 1 || run.dayOfMonth === 21
      ? "st"
      : run.dayOfMonth === 2 || run.dayOfMonth === 22
        ? "nd"
        : run.dayOfMonth === 3 || run.dayOfMonth === 23
          ? "rd"
          : "th";
  return `Every month on the ${run.dayOfMonth}${suffix}, from ${formatDayKey(run.startsOn)}`;
};

/**
 * Checks a run before it is scheduled or sent.
 *
 * @param recipientCount - How many accounts its audience covers today.
 */
export const validateInvoiceRun = (
  run: InvoiceRun,
  recipientCount: number,
): InvoiceRunErrors => {
  const errors: InvoiceRunErrors = {};

  if (!run.name.trim()) errors.name = "Add a name.";
  if (!invoiceTemplates.some((template) => template.id === run.templateId))
    errors.templateId = "Pick an invoice template.";
  if (!/^[A-Za-z0-9-]{1,10}$/.test(run.numberPrefix))
    errors.numberPrefix = "Use up to 10 letters, numbers or dashes.";
  if (
    !Number.isInteger(run.dueInDays) ||
    run.dueInDays < 0 ||
    run.dueInDays > 90
  )
    errors.dueInDays = "Use 0 to 90 days.";
  if (!run.values.fromName?.trim())
    errors.fromName = "Add who the invoice is from, in the From section.";
  if (run.schedule !== "now" && !run.startsOn) errors.startsOn = "Pick a day.";
  if (
    run.schedule === "monthly" &&
    (!Number.isInteger(run.dayOfMonth) ||
      run.dayOfMonth < 1 ||
      run.dayOfMonth > 28)
  ) {
    errors.dayOfMonth = "Use a day from 1 to 28.";
  }
  if (recipientCount === 0) errors.recipients = "Nobody is on this plan yet.";

  return errors;
};

/**
 * The invoice values a new run starts with: the issuer as sender and the
 * usual payment note, ready for the superadmin to edit.
 */
export const defaultInvoiceValues = (
  issuer: InvoiceIssuer = defaultInvoiceIssuer,
): Record<string, string> => ({
  fromAddress: issuer.address,
  fromEmail: issuer.email,
  fromName: issuer.companyName,
  fromPhone: issuer.phone,
  paymentInstructions:
    "Paid automatically from the card on your account. Nothing to do.",
  tax: "",
  title: "Invoice",
});

/** A blank draft run. `id` is `""` until the server creates it. */
export const createInvoiceRun = (now: number = Date.now()): InvoiceRun => ({
  audience: "all",
  dayOfMonth: 1,
  dueInDays: 14,
  id: "",
  lastIssueDay: "",
  lastSentAt: null,
  name: "",
  numberPrefix: "DOK-",
  schedule: "monthly",
  sentCount: 0,
  startsOn: "",
  state: "draft",
  templateId: invoiceTemplates[0]?.id ?? "",
  updatedAt: now,
  values: defaultInvoiceValues(),
});

/** A subscriber as the editor's client prefill expects one. */
export const accountAsClient = (account: AdminUserAccount): Client => ({
  address: "",
  brn: "",
  companyName: account.companyName ?? "",
  createdAt: account.createdAt ?? 0,
  email: account.email,
  id: account.uid,
  name: account.displayName,
  nationalId: "",
  phone: "",
  updatedAt: account.updatedAt ?? 0,
});

const monthName = (day: string) => {
  const [year, month] = day.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
};

/**
 * Eight upper-case hex characters from a string (32-bit FNV-1a). Not for
 * secrets: it only spreads run and account IDs into short, stable references,
 * and runs in the browser preview as well as on the server.
 */
const shortReference = (text: string): string => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return hash.toString(16).toUpperCase().padStart(8, "0");
};

/**
 * The invoice number for one subscriber in one run and month: prefix, period
 * and a reference made from the run and the account.
 *
 * It depends on nothing that can change between a send and its retry (not the
 * subscriber's name or position, not who else is on the plan), and two runs
 * with the same prefix in the same month give different numbers.
 *
 * @example
 * invoiceNumber("DOK-", "2026-12-01", "run_abc", "u_8fK2qL9xTz"); // "DOK-202612-1F3A9C07" (reference varies)
 */
export const invoiceNumber = (
  prefix: string,
  issueDay: string,
  runId: string,
  uid: string,
): string =>
  `${prefix}${issueDay.slice(0, 4)}${issueDay.slice(5, 7)}-${shortReference(`${runId}|${uid}`)}`;

/** The plan line every subscriber's invoice starts with. */
export const planLineItem = (
  account: AdminUserAccount,
  issueDay: string,
): LineItem | null => {
  const price = monthlyPlanPrices[account.role];
  if (price === undefined) return null;

  return {
    description: `Dokiments ${planLabels[account.role]} plan, ${monthName(issueDay)}`,
    price: price.toFixed(2),
    quantity: "1",
  };
};

/**
 * The field values of one subscriber's invoice, ready for `TemplateDocument`
 * and the invoice email.
 *
 * Starts from the run's filled-in values, then sets every
 * {@link perSubscriberKeys} field: recipient through `clientPrefillValues`
 * (the editor's own rules), number, issue and due dates, and the plan line
 * ahead of any extra lines, with subtotal and total recomputed.
 *
 * @returns `{}` for an account not on a monthly plan.
 */
export const subscriberInvoiceValues = ({
  account,
  issueDay,
  run,
  template,
}: {
  account: AdminUserAccount;
  issueDay: string;
  run: Pick<InvoiceRun, "dueInDays" | "id" | "numberPrefix" | "values">;
  template: MarketplaceTemplate;
}): Record<string, string> => {
  const planLine = planLineItem(account, issueDay);
  if (!planLine) return {};

  const extraLines = (readLineItems(run.values.items ?? "") ?? []).filter(
    (row) => row.description.trim() || row.price.trim(),
  );
  const items = writeLineItems([planLine, ...extraLines]);
  const subtotal = sumLineItems(items);
  const tax = run.values.tax ?? "";

  return {
    ...run.values,
    ...clientPrefillValues(accountAsClient(account), template.fields),
    date: issueDay,
    dueDate: addDays(issueDay, run.dueInDays),
    invoiceNumber: invoiceNumber(
      run.numberPrefix,
      issueDay,
      run.id,
      account.uid,
    ),
    items,
    subtotal: `$${subtotal}`,
    total: `$${computeTotal(subtotal, tax)}`,
  };
};
