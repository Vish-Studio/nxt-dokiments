import { timingSafeEqual } from "node:crypto";

import { adminPortalEnabled } from "@/lib/admin/feature-flag";
import { toDayKey } from "@/lib/admin/schedule";
import { ApiError, handleApiError } from "@/lib/api/errors";
import { signInWithFirebase } from "@/lib/firebase/server-identity";
import { recordScheduledInvoiceRuns } from "@/lib/firebase/server-admin-audit";
import {
  getInvoiceCronConfig,
  hasInvoiceCronConfig,
} from "@/lib/invoices/config";
import { runDueInvoiceRuns } from "@/lib/invoices/run-due-invoices";

/** Every due run's emails at the provider's pace can take a few minutes. */
export const maxDuration = 300;

/** Compares secrets in constant time so the check leaks nothing about the secret. */
const secretMatches = (given: string, expected: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * `GET /api/cron/invoices`
 *
 * The daily scheduled invoice send, called by Vercel Cron (`vercel.json`) with
 * `Authorization: Bearer $CRON_SECRET`. Signs in as the billing account
 * (`BILLING_ACCOUNT_EMAIL`, a superadmin) and sends every run that owes an
 * issue day (see `runDueInvoiceRuns`). Safe to call twice in a day: anyone
 * already billed is skipped. Each run it handles is recorded in the audit log
 * under the fixed "Scheduled invoice send" actor (`recordScheduledInvoiceRuns`);
 * a failed audit write never changes the reply.
 *
 * @returns `{ runs: DueRunResult[] }`, empty when nothing is due.
 * @returns `{ error: string }` with status `404` while the admin portal is
 *   switched off ({@link adminPortalEnabled}); nothing is sent.
 * @returns `{ error: string }` with status `401` without the right secret (or
 *   with no `CRON_SECRET` set).
 * @returns `{ error: string }` with status `503` when the billing account is not
 *   configured or cannot sign in, or Firebase could not be reached.
 */
export const GET = async (request: Request) => {
  try {
    // Invoices belong to the portal: switched off, nothing is billed.
    if (!adminPortalEnabled) throw new ApiError(404, "Not found.");

    const config = getInvoiceCronConfig();

    // Secret first, so an unauthenticated caller can't tell whether the job
    // is configured. With no CRON_SECRET set, nothing can authenticate.
    const header = request.headers.get("authorization") ?? "";
    if (
      !config.cronSecret ||
      !secretMatches(header, `Bearer ${config.cronSecret}`)
    ) {
      throw new ApiError(401, "Unauthorized.");
    }

    if (!hasInvoiceCronConfig(config)) {
      throw new ApiError(503, "Scheduled invoices are not configured.");
    }

    const { idToken } = await signInWithFirebase({
      email: config.accountEmail,
      password: config.accountPassword,
    }).catch(() => {
      throw new ApiError(503, "The billing account could not sign in.");
    });

    const runs = await runDueInvoiceRuns({ idToken, today: toDayKey() });
    await recordScheduledInvoiceRuns(runs, idToken);
    console.info(`[invoices] scheduled send handled ${runs.length} run(s)`);

    return Response.json({ runs });
  } catch (error) {
    return handleApiError(error);
  }
};
