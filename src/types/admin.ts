import type { AuthProviderId, UserRole } from "@/types/auth";
import type { FeedbackEntry } from "@/types/feedback";

/**
 * One account as the admin portal lists it, read from `users/{uid}`.
 *
 * A narrow projection of the profile document: business details such as the
 * address or BRN are left out because no admin screen needs them.
 */
export type AdminUserAccount = {
  /** The account's business name, when they filled it in. */
  companyName?: string;
  /** Epoch milliseconds the profile was created, or `null` for profiles written before `createdAt` existed. */
  createdAt: number | null;
  displayName: string;
  email: string;
  provider: AuthProviderId;
  role: UserRole;
  uid: string;
  /** Epoch milliseconds of the last profile write, or `null` when absent. */
  updatedAt: number | null;
};

/** One account with what the portal knows about it from other collections. */
export type AdminUserDetail = {
  account: AdminUserAccount;
  /** Everything this account sent through the feedback form, most recent first. */
  feedback: FeedbackEntry[];
};

/** One newsletter subscription, read from `newsletter/{subscriberId}`. */
export type NewsletterSubscriber = {
  /** Epoch milliseconds of the subscription, or `null` when absent. */
  createdAt: number | null;
  email: string;
  /** Document ID: a server-side hash of the address. */
  id: string;
  /** Always `"subscribed"` today; the rules accept nothing else. */
  status: string;
};

/**
 * What the Newsletter page shows: every subscriber, and which of them also have
 * an account. The check is made on the server, so no account or account email
 * reaches the browser.
 */
export type NewsletterSummary = {
  subscribers: NewsletterSubscriber[];
  /**
   * IDs of the subscribers whose address belongs to an account, matched without
   * regard to case. `null` when it could not be checked reliably (no admin
   * service account, a refused lookup, or too many subscribers to check).
   */
  withAccount: string[] | null;
};

/** One switch that changes how the product behaves, as the System page shows it. */
export type AdminFeatureFlag = {
  description: string;
  /** Environment variable that controls it, e.g. `NEXT_PUBLIC_DOCUMENT_SHARING_ENABLED`. */
  envKey: string;
  isOn: boolean;
  label: string;
};

/** One configuration check on the System page. */
export type AdminHealthCheck = {
  /** What to fix when it fails. Absent when the check passes. */
  hint?: string;
  isHealthy: boolean;
  label: string;
};

/** Everything the System page reads from the server. */
export type AdminSystemStatus = {
  /** Accounts with `role: "superadmin"`. */
  administrators: AdminUserAccount[];
  checks: AdminHealthCheck[];
  flags: AdminFeatureFlag[];
  /** `package.json` version of the running build, e.g. `0.1.0`. */
  version: string;
};

/**
 * Which admin area an action happened in. Each maps to a sidebar section, so
 * the audit log can link back to it.
 */
export type AdminAuditArea =
  "Feedback" | "Invoices" | "Newsletter" | "Plans" | "System" | "Users";

/** One recorded admin action, read from `auditLog/{id}`. */
export type AdminAuditEntry = {
  /** What was done, as a sentence fragment: "Viewed accounts". */
  action: string;
  /** Display name of the administrator at the time of the action. */
  adminName: string;
  /** UID of the administrator who made the request. */
  adminUid: string;
  area: AdminAuditArea;
  /** Epoch milliseconds the request was made. */
  at: number;
  id: string;
  /** Whether the action removed or blocked something, shown in red. */
  isDestructive: boolean;
  /** HTTP method of the request. */
  method: string;
  /** What it was done to: a UID or record ID from the URL, or `All` for a list. */
  target: string;
};

/** One page of the audit log, newest first. */
export type AdminAuditPage = {
  entries: AdminAuditEntry[];
  /** Pass as `before` to load the next, older page, or `null` on the last page. */
  nextCursor: number | null;
};

/** Where the next page of accounts starts: just after the last account of this one. */
export type AdminAccountCursor = {
  /** The last account's `createdAt`, as Firestore's exact ISO timestamp. */
  createdAt: string;
  uid: string;
};

/** One page of the Users list, newest account first. */
export type AdminAccountPage = {
  accounts: AdminUserAccount[];
  /** Pass as the next request's cursor, or `null` on the last page. */
  nextCursor: AdminAccountCursor | null;
  /**
   * Every account, counted by Firestore. Sent with the first page only (`null`
   * after that), so the screen can say how many accounts there are and how many
   * it could not list.
   */
  total: number | null;
};

/** One week of sign-ups, for the Overview chart. */
export type AdminSignupWeek = {
  count: number;
  /** Epoch milliseconds at the start (inclusive) of the 7-day window. */
  weekStart: number;
};

/**
 * What the Overview and Plans pages show about accounts: numbers only, counted
 * by Firestore, so no account and no email leaves the server.
 */
export type AdminAccountCounts = {
  /** Epoch milliseconds the counts were taken, and where the last sign-up week ends. */
  asOf: number;
  /** Accounts on each plan; every role is present, at `0` when nobody holds it. */
  byRole: Record<UserRole, number>;
  /** Accounts created in the 7 days before `asOf`. */
  newThisWeek: number;
  /** Paying accounts: Silver and Gold. */
  paid: number;
  /** Sign-ups per rolling 7-day week, oldest first, ending at `asOf`. */
  signups: AdminSignupWeek[];
  /** Every account. */
  total: number;
};
