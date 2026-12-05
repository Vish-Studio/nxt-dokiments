import { z } from "zod";

import { parseQuery } from "@/lib/api/validate";
import { withSuperadmin } from "@/lib/api/with-superadmin";
import { listBillingAccounts } from "@/lib/firebase/server-admin-portal";
import {
  listInvoiceRecords,
  listInvoiceRuns,
} from "@/lib/firebase/server-invoice-runs";

const querySchema = z.object({
  invoiced: z.enum(["true", "false"]).default("false"),
});

/**
 * `GET /api/admin/billing-accounts`
 * `GET /api/admin/billing-accounts?invoiced=true`
 *
 * The accounts billing screens act on: everyone on Silver or Gold, asked of
 * Firestore directly instead of listing every account. With `invoiced=true` it
 * also includes any account that has an invoice on record, so the invoice
 * history can still name someone who has since left a paid plan.
 *
 * @returns `{ accounts: AdminUserAccount[] }`, newest first.
 * @returns `{ error: string }` with status `400` for a malformed `invoiced`.
 * @returns `{ error: string }` with status `401` when no session is present.
 * @returns `{ error: string }` with status `404` for anyone but a superadmin.
 * @returns `{ error: string }` with status `503` when Firestore could not be reached.
 */
export const GET = withSuperadmin(async (request, _context, session) => {
  const { invoiced } = parseQuery(
    new URL(request.url).searchParams,
    querySchema,
  );
  let invoicedUids: string[] = [];

  if (invoiced === "true") {
    const runs = await listInvoiceRuns(session.idToken);
    const records = await listInvoiceRecords(
      runs.map((run) => run.id),
      session.idToken,
    );
    invoicedUids = records.map((record) => record.uid);
  }

  return Response.json({
    accounts: await listBillingAccounts(session.idToken, invoicedUids),
  });
});
