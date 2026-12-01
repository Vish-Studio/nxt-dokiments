import "server-only";

/**
 * Settings for the daily scheduled invoice send (`GET /api/cron/invoices`).
 * All server-only; none may get a `NEXT_PUBLIC_` prefix.
 */
export type InvoiceCronConfig = {
  /**
   * Email of the Firebase account the job signs in as. It must have
   * `role: "superadmin"` on `users/{uid}`, like the seed script's account.
   * From `BILLING_ACCOUNT_EMAIL`.
   */
  accountEmail: string;
  /** That account's password. From `BILLING_ACCOUNT_PASSWORD`. */
  accountPassword: string;
  /**
   * Shared secret Vercel Cron sends as `Authorization: Bearer <secret>`.
   * From `CRON_SECRET`.
   */
  cronSecret: string;
};

/** Reads the scheduled-send settings from the environment. */
export const getInvoiceCronConfig = (): InvoiceCronConfig => ({
  accountEmail: process.env.BILLING_ACCOUNT_EMAIL?.trim() ?? "",
  accountPassword: process.env.BILLING_ACCOUNT_PASSWORD ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
});

/**
 * Whether the scheduled send can run. While it is `false` the cron route
 * answers 503 and scheduled runs wait; Send now in the portal still works,
 * because it uses the signed-in superadmin's own session.
 */
export const hasInvoiceCronConfig = (
  config: InvoiceCronConfig = getInvoiceCronConfig(),
): boolean =>
  Boolean(config.accountEmail && config.accountPassword && config.cronSecret);
