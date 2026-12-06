import "server-only";

import packageJson from "../../../package.json";

import { getAdminAccessToken } from "@/lib/firebase/server-admin";
import { findEmailsWithAccount } from "@/lib/firebase/server-admin-accounts";
import { listFeedbackForUser } from "@/lib/firebase/server-feedback";
import { hasServerFirebaseConfig } from "@/lib/firebase/server-config";
import {
  countFirestoreDocuments,
  type FirestoreDocument,
  getDocumentId,
  getFirestoreDocument,
  listFirestoreCollection,
  readString,
  readTimestamp,
  runFirestoreQuery,
  toArrayValue,
  toReferenceValue,
  toStringValue,
  toTimestampValue,
} from "@/lib/firebase/server-firestore";
import { tierLocksDisabled } from "@/lib/market-place";
import { pushNotificationsEnabled } from "@/lib/push/feature-flag";
import { documentSharingEnabled } from "@/lib/sharing/feature-flag";
import { normaliseEmail } from "@/lib/sharing/email";
import type {
  AdminAccountCounts,
  AdminAccountCursor,
  AdminAccountPage,
  AdminHealthCheck,
  AdminSystemStatus,
  AdminUserAccount,
  AdminUserDetail,
  NewsletterSubscriber,
  NewsletterSummary,
} from "@/types/admin";
import type { AuthProviderId, AuthSession, UserRole } from "@/types/auth";
import { userRoles } from "@/types/auth";

/** Epoch milliseconds from a Firestore timestamp field, or `null` when absent or unreadable. */
const toEpoch = (value: string | undefined): number | null => {
  if (!value) return null;

  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
};

const toRole = (value: string | undefined): UserRole =>
  userRoles.includes(value as UserRole) ? (value as UserRole) : "free";

const toProvider = (value: string | undefined): AuthProviderId =>
  value === "google" ? "google" : "password";

/**
 * Reads one `users/{uid}` document as the admin portal lists it.
 *
 * Falls back the same way `server-user-profile.ts` does (unknown role → free,
 * missing provider → password), so an account shows the plan the app itself
 * would give it.
 */
const parseAccount = (document: FirestoreDocument): AdminUserAccount => {
  const fields = document.fields ?? {};
  const email = readString(fields.email) ?? "";

  return {
    companyName: readString(fields.companyName) || undefined,
    createdAt: toEpoch(readTimestamp(fields.createdAt)),
    displayName: readString(fields.displayName) || email.split("@")[0] || "Unnamed account",
    email,
    provider: toProvider(readString(fields.provider)),
    role: toRole(readString(fields.role)),
    uid: getDocumentId(document),
    updatedAt: toEpoch(readTimestamp(fields.updatedAt)),
  };
};

/**
 * Every account, newest first.
 *
 * Reads the whole `users` collection, as the other list helpers do; fine at
 * today's size, and the reason paging (`runQuery` with a cursor) is the first
 * thing to add when the user count grows. The rules let only a superadmin list
 * it.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @throws `FirestorePermissionDeniedError` for anyone else.
 */
export const listUserAccounts = async (idToken: string): Promise<AdminUserAccount[]> => {
  const documents = await listFirestoreCollection("users", idToken);

  return documents
    .map(parseAccount)
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
};

const WEEK_MS = 7 * 86_400_000;
const SIGNUP_WEEKS = 12;

/**
 * Account totals for the Overview and Plans pages, counted by Firestore.
 *
 * Runs `count` aggregation queries in parallel (a total, a count for each plan
 * except Free, and one per sign-up week) so only numbers come back. Free is
 * the total minus the other plans, which keeps a profile with a missing or
 * unknown `role` counted as Free, as the account list reads it. Profiles with no
 * `createdAt` are left out of the sign-up weeks, as they always were.
 *
 * Costs about 17 reads however many accounts there are, so it is cheaper than
 * listing them once there are more than that.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @param now - Epoch milliseconds the last sign-up week ends at; defaults to the current time.
 * @throws `FirestorePermissionDeniedError` for anyone but a superadmin.
 */
export const getAccountCounts = async (
  idToken: string,
  now: number = Date.now(),
): Promise<AdminAccountCounts> => {
  const countRole = (role: UserRole) =>
    countFirestoreDocuments(
      "users",
      { field: "role", op: "EQUAL", value: toStringValue(role) },
      idToken,
    );
  const firstStart = now - SIGNUP_WEEKS * WEEK_MS;
  const weekStarts = Array.from(
    { length: SIGNUP_WEEKS },
    (_, index) => firstStart + index * WEEK_MS,
  );
  const otherRoles = userRoles.filter((role) => role !== "free");

  const [total, roleCounts, signupCounts] = await Promise.all([
    countFirestoreDocuments("users", [], idToken),
    Promise.all(otherRoles.map(countRole)),
    Promise.all(
      weekStarts.map((weekStart) =>
        countFirestoreDocuments(
          "users",
          [
            {
              field: "createdAt",
              op: "GREATER_THAN_OR_EQUAL",
              value: toTimestampValue(new Date(weekStart)),
            },
            {
              field: "createdAt",
              op: "LESS_THAN",
              value: toTimestampValue(new Date(weekStart + WEEK_MS)),
            },
          ],
          idToken,
        ),
      ),
    ),
  ]);

  const byRole = Object.fromEntries(
    userRoles.map((role) => [role, 0]),
  ) as Record<UserRole, number>;
  otherRoles.forEach((role, index) => {
    byRole[role] = roleCounts[index];
  });
  byRole.free = Math.max(0, total - roleCounts.reduce((sum, n) => sum + n, 0));

  return {
    asOf: now,
    byRole,
    newThisWeek: signupCounts[SIGNUP_WEEKS - 1],
    paid: byRole.silver + byRole.gold,
    signups: weekStarts.map((weekStart, index) => ({
      count: signupCounts[index],
      weekStart,
    })),
    total,
  };
};

/** How many accounts one page of the Users list holds. */
export const ACCOUNT_PAGE_SIZE = 50;

/**
 * One page of accounts, newest first.
 *
 * Orders by `createdAt` then document ID and resumes after a cursor, so reading
 * page N costs one page of reads however far back it is, and accounts created
 * in the same instant are neither repeated nor skipped. It uses single-field
 * indexes only, so it needs no composite index.
 *
 * Firestore leaves out documents that lack the ordered field, so a profile
 * written before `createdAt` existed is not listed. The first page therefore
 * carries a `total` from a count query, and the screen reports the difference.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @param after - The previous page's `nextCursor`; omit for the newest page.
 * @throws `FirestorePermissionDeniedError` for anyone but a superadmin.
 */
export const listAccountPage = async (
  idToken: string,
  after?: AdminAccountCursor,
): Promise<AdminAccountPage> => {
  const [documents, total] = await Promise.all([
    runFirestoreQuery(
      "users",
      [],
      idToken,
      ACCOUNT_PAGE_SIZE + 1,
      [
        { direction: "DESCENDING", field: "createdAt" },
        { direction: "DESCENDING", field: "__name__" },
      ],
      after
        ? [
            { timestampValue: after.createdAt },
            toReferenceValue(`users/${after.uid}`),
          ]
        : undefined,
    ),
    after ? Promise.resolve(null) : countFirestoreDocuments("users", [], idToken),
  ]);
  const page = documents.slice(0, ACCOUNT_PAGE_SIZE);
  const last = page[page.length - 1];
  const lastCreatedAt = last ? readTimestamp(last.fields?.createdAt) : undefined;

  return {
    accounts: page.map(parseAccount),
    nextCursor:
      documents.length > ACCOUNT_PAGE_SIZE && last && lastCreatedAt
        ? { createdAt: lastCreatedAt, uid: getDocumentId(last) }
        : null,
    total,
  };
};

/** The most paying accounts {@link listBillingAccounts} returns before it refuses. */
export const MAX_BILLING_ACCOUNTS = 5000;

/**
 * Silver and Gold accounts, and optionally the accounts that have been invoiced.
 *
 * Billing screens (Invoices, the invoice run editor) only act on accounts on a
 * monthly plan, so this asks Firestore for `role in [silver, gold]` instead of
 * listing every account. The invoice history also names accounts that were
 * billed and have since left a paid plan, so `extraUids` loads those by ID and
 * adds the ones the plan query did not return.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @param extraUids - Accounts to include whatever their plan; unknown UIDs are skipped.
 * @returns The accounts, newest first.
 * @throws `FirestorePermissionDeniedError` for anyone but a superadmin, and an
 *   `Error` when more than {@link MAX_BILLING_ACCOUNTS} accounts are on a paid
 *   plan, rather than silently returning a partial list.
 */
export const listBillingAccounts = async (
  idToken: string,
  extraUids: readonly string[] = [],
): Promise<AdminUserAccount[]> => {
  const documents = await runFirestoreQuery(
    "users",
    {
      field: "role",
      op: "IN",
      value: toArrayValue([toStringValue("silver"), toStringValue("gold")]),
    },
    idToken,
    MAX_BILLING_ACCOUNTS + 1,
  );

  if (documents.length > MAX_BILLING_ACCOUNTS) {
    throw new Error("Too many paying accounts to list at once.");
  }

  const accounts = documents.map(parseAccount);
  const known = new Set(accounts.map((account) => account.uid));
  const missing = [...new Set(extraUids)].filter((uid) => !known.has(uid));
  const extras = await Promise.all(
    missing.map((uid) => getFirestoreDocument(`users/${uid}`, idToken)),
  );

  extras.forEach((document, index) => {
    if (document) {
      accounts.push(
        parseAccount({
          ...document,
          name: document.name ?? `users/${missing[index]}`,
        }),
      );
    }
  });

  return accounts.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
};

/**
 * Every administrator, newest first.
 *
 * Asks Firestore for `role == superadmin` rather than listing every account, so
 * the System page costs the reads of the administrators, not of the whole user
 * base. The rules let only a superadmin run the query.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @returns Up to 200 administrators.
 * @throws `FirestorePermissionDeniedError` for anyone else.
 */
export const listAdministrators = async (
  idToken: string,
): Promise<AdminUserAccount[]> => {
  const documents = await runFirestoreQuery(
    "users",
    { field: "role", op: "EQUAL", value: toStringValue("superadmin") },
    idToken,
  );

  return documents
    .map(parseAccount)
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
};

/**
 * One account and everything the portal can see about it.
 *
 * Only the profile and feedback are real: the account's documents, shares and
 * devices are owner-only in the rules, so the detail page leaves them out
 * rather than guess.
 *
 * @param uid - The account to load. Already validated as a plain ID by the route.
 * @param session - A superadmin's session.
 * @returns The account, or `null` when no profile has that UID.
 */
export const getUserDetail = async (
  uid: string,
  session: AuthSession,
): Promise<AdminUserDetail | null> => {
  const [document, feedback] = await Promise.all([
    getFirestoreDocument(`users/${uid}`, session.idToken),
    listFeedbackForUser(session, uid),
  ]);

  if (!document) return null;

  return {
    account: parseAccount({ ...document, name: document.name ?? `users/${uid}` }),
    feedback,
  };
};

/**
 * Every newsletter subscriber, and which of them also have an account.
 *
 * The account check runs against Firebase Auth with the admin service account,
 * which matches addresses without regard to case, and only the IDs of matching
 * subscribers leave this function. It never fails the page: with no admin
 * service account, a refused lookup or too many subscribers to check,
 * `withAccount` is `null` and the subscribers are returned as usual.
 *
 * @param idToken - A superadmin's Firebase ID token.
 * @throws Like {@link listNewsletterSubscribers} when the subscribers cannot be read.
 */
export const getNewsletterSummary = async (
  idToken: string,
): Promise<NewsletterSummary> => {
  const subscribers = await listNewsletterSubscribers(idToken);
  const matched = await getAdminAccessToken()
    .then((token) =>
      findEmailsWithAccount(
        subscribers.map((subscriber) => subscriber.email),
        token,
      ),
    )
    .catch(() => null);

  return {
    subscribers,
    withAccount:
      matched === null
        ? null
        : subscribers
            .filter((subscriber) => matched.has(normaliseEmail(subscriber.email)))
            .map((subscriber) => subscriber.id),
  };
};

/**
 * Every newsletter subscriber, newest first.
 *
 * Needs the superadmin `read` rule on `newsletter/{id}`; until those rules are
 * deployed the read is refused and the page shows its error state.
 *
 * @param idToken - A superadmin's Firebase ID token.
 */
export const listNewsletterSubscribers = async (
  idToken: string,
): Promise<NewsletterSubscriber[]> => {
  const documents = await listFirestoreCollection("newsletter", idToken);

  return documents
    .map((document) => {
      const fields = document.fields ?? {};

      return {
        createdAt: toEpoch(readTimestamp(fields.createdAt)),
        email: readString(fields.email) ?? "",
        id: getDocumentId(document),
        status: readString(fields.status) ?? "subscribed",
      };
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
};

/** Whether every named environment variable has a value. Values are never returned. */
const hasEnv = (...keys: string[]) => keys.every((key) => Boolean(process.env[key]?.trim()));

/**
 * Configuration checks, worked out from which variables are set.
 *
 * Reports presence only, never a value, so the page cannot leak a secret. Push
 * keys are checked only when push is switched on, since they are not needed
 * otherwise.
 */
const buildHealthChecks = (): AdminHealthCheck[] => {
  const checks: AdminHealthCheck[] = [
    {
      hint: "Set FIREBASE_API_KEY, FIREBASE_PROJECT_ID and FIREBASE_AUTH_DOMAIN.",
      isHealthy: hasServerFirebaseConfig(),
      label: "Firebase",
    },
    {
      hint: "Set SESSION_SECRET to at least 32 characters.",
      isHealthy: (process.env.SESSION_SECRET?.length ?? 0) >= 32,
      label: "Session secret",
    },
    {
      hint: "Set RESEND_API_KEY and EMAIL_FROM.",
      isHealthy: hasEnv("RESEND_API_KEY", "EMAIL_FROM"),
      label: "Email provider",
    },
    {
      hint: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
      isHealthy: hasEnv("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"),
      label: "Google sign-in",
    },
    {
      hint: "Set NEXT_PUBLIC_SITE_URL to the public address.",
      isHealthy: hasEnv("NEXT_PUBLIC_SITE_URL"),
      label: "Site address",
    },
  ];

  if (pushNotificationsEnabled) {
    checks.push({
      hint: "Set NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT.",
      isHealthy: hasEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"),
      label: "Push keys",
    });
  }

  return checks.map((check) => (check.isHealthy ? { ...check, hint: undefined } : check));
};

/**
 * What the System page shows: switches, configuration checks, the running
 * version and who the administrators are.
 *
 * Flags are read-only here because they are environment variables baked into
 * the build; changing one means a redeploy, which the page says.
 *
 * @param idToken - A superadmin's Firebase ID token, used to list administrators.
 */
export const getSystemStatus = async (idToken: string): Promise<AdminSystemStatus> => {
  return {
    administrators: await listAdministrators(idToken),
    checks: buildHealthChecks(),
    flags: [
      {
        description: "Share documents by link and collect signatures.",
        envKey: "NEXT_PUBLIC_DOCUMENT_SHARING_ENABLED",
        isOn: documentSharingEnabled,
        label: "Document sharing",
      },
      {
        description: "Ask for permission and send push notifications.",
        envKey: "NEXT_PUBLIC_PUSH_NOTIFICATIONS_ENABLED",
        isOn: pushNotificationsEnabled,
        label: "Push notifications",
      },
      {
        description: "Every template is free for every plan, for the public launch.",
        envKey: "NEXT_PUBLIC_DISABLE_TIER_LOCKS",
        isOn: tierLocksDisabled,
        label: "Launch unlock",
      },
    ],
    version: packageJson.version,
  };
};
