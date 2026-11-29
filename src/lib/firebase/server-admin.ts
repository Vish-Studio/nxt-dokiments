import "server-only";

import { createSign } from "node:crypto";

import { resolveFirebaseEndpoints } from "@/lib/firebase/endpoints";
import { fetchUpstream } from "@/lib/http/fetch-upstream";

/**
 * Server-side access that is NOT tied to a signed-in user. See
 * `docs/push-notifications.md`.
 *
 * Everything else in this app acts with the caller's own Firebase ID token, so
 * `firestore.rules` is a second gate behind every route. A service account
 * bypasses those rules entirely. It exists for the one case where the caller
 * cannot be the actor: a push to **another** user (the owner when a recipient
 * signs, a recipient when an owner shares). Keep it confined to that: callers go
 * through `sendPushToUid`, never through this module directly.
 */

/** The fields of a service-account key file this module needs. */
export type ServiceAccount = {
  /** `client_email` from the key file. */
  clientEmail: string;
  /** `private_key` from the key file, PEM encoded. */
  privateKey: string;
};

/** What the access token may do: read Firestore data and look up Auth accounts. */
const SCOPES = [
  "https://www.googleapis.com/auth/datastore",
  "https://www.googleapis.com/auth/identitytoolkit",
].join(" ");

const TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Refresh a minute early so a token never expires mid-request. */
const EXPIRY_SKEW_MS = 60_000;

/**
 * The literal bearer token the emulators accept as an admin that bypasses rules.
 * Only ever used when an emulator host is set, which is never on Vercel Production.
 */
const EMULATOR_ADMIN_TOKEN = "owner";

/**
 * Reads the service account from `FIREBASE_SERVICE_ACCOUNT`, the key file's JSON
 * (raw, or base64 of it, which survives hosting dashboards that mangle newlines).
 *
 * @returns The account, or `null` when unset or unreadable. Never throws, and
 *   never logs the value.
 */
export const getServiceAccount = (): ServiceAccount | null => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;

  try {
    const json = raw.startsWith("{")
      ? raw
      : Buffer.from(raw, "base64").toString("utf8");
    const parsed = JSON.parse(json) as {
      client_email?: unknown;
      private_key?: unknown;
    };

    if (
      typeof parsed.client_email !== "string" ||
      typeof parsed.private_key !== "string"
    ) {
      return null;
    }

    return {
      clientEmail: parsed.client_email,
      // Env managers often turn the key's newlines into literal `\n`.
      privateKey: parsed.private_key.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
};

/**
 * Whether admin access is available: a service account is configured, or the
 * local emulators are in use (which need no credentials).
 */
export const hasAdminConfig = (): boolean =>
  resolveFirebaseEndpoints().emulating || getServiceAccount() !== null;

const base64Url = (value: string | Buffer) =>
  Buffer.from(value).toString("base64url");

/** Builds the signed JWT Google exchanges for an access token (RS256). */
const signAssertion = (account: ServiceAccount, nowSeconds: number): string => {
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      aud: TOKEN_URL,
      exp: nowSeconds + 3600,
      iat: nowSeconds,
      iss: account.clientEmail,
      scope: SCOPES,
    }),
  );
  const signature = createSign("RSA-SHA256")
    .update(`${header}.${claims}`)
    .sign(account.privateKey);

  return `${header}.${claims}.${base64Url(signature)}`;
};

let cached: { expiresAt: number; token: string } | null = null;
let inFlight: Promise<string> | null = null;

const fetchAccessToken = async (account: ServiceAccount): Promise<string> => {
  const now = Date.now();
  const response = await fetchUpstream(TOKEN_URL, {
    body: new URLSearchParams({
      assertion: signAssertion(account, Math.floor(now / 1000)),
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    }),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    method: "POST",
  });

  const body = (await response.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
  } | null;

  if (!response.ok || !body?.access_token) {
    // The response can echo details of the key, so only the status is surfaced.
    throw new Error(
      `Service account token request failed (${response.status}).`,
    );
  }

  cached = {
    expiresAt: now + (body.expires_in ?? 3600) * 1000 - EXPIRY_SKEW_MS,
    token: body.access_token,
  };

  return body.access_token;
};

/**
 * Returns a bearer token with admin access, cached until shortly before it
 * expires and shared by concurrent callers.
 *
 * Against the emulators it returns the emulator's admin token without any
 * credentials.
 *
 * @throws When no service account is configured, or Google rejects the key.
 *   Callers sit inside `after()` and must catch.
 */
export const getAdminAccessToken = async (): Promise<string> => {
  if (resolveFirebaseEndpoints().emulating) return EMULATOR_ADMIN_TOKEN;

  if (cached && cached.expiresAt > Date.now()) return cached.token;

  const account = getServiceAccount();
  if (!account) throw new Error("No service account is configured.");

  inFlight ??= fetchAccessToken(account).finally(() => {
    inFlight = null;
  });

  return inFlight;
};

/** Clears the cached token. For tests. */
export const resetAdminAccessTokenCache = (): void => {
  cached = null;
  inFlight = null;
};
