import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { InvoiceRecord } from "@/lib/admin/invoices/subscriber-billing";
import type { InvoiceRun } from "@/lib/admin/invoices/subscriber-invoice";

import { queryKeys } from "@/lib/query/keys";
import { UnauthorizedError } from "@/lib/query/unauthorized-error";
import type {
  AdminSystemStatus,
  AdminUserAccount,
  AdminUserDetail,
  NewsletterSubscriber,
} from "@/types/admin";
import type { FeedbackEntry } from "@/types/feedback";

/** What a superadmin may save on an invoice run (the server owns the rest). */
export type InvoiceRunInput = Pick<
  InvoiceRun,
  | "audience"
  | "dayOfMonth"
  | "dueInDays"
  | "name"
  | "numberPrefix"
  | "schedule"
  | "startsOn"
  | "state"
  | "templateId"
  | "values"
>;

/** What one Send now did, from `POST /api/admin/invoices/{id}/send`. */
export type InvoiceSendSummary = {
  failed: number;
  issueDay: string;
  needsReview: number;
  remaining: number;
  sent: number;
  skipped: number;
  total: number;
  undeliverable: number;
};

/**
 * Admin data changes slowly and every read costs a full-collection scan, so
 * results stay fresh for a minute and are not refetched on window focus. The
 * banner's refresh button still refetches on demand.
 */
const ADMIN_STALE_MS = 60_000;

/**
 * GETs an `/api/admin` route and returns one field of its JSON body.
 *
 * @throws `UnauthorizedError` on 401 so the shared auth handling signs the user out.
 * @throws An `Error` with `fallback` as its message on any other failure; the
 *   route's own text is not shown, because a 404 here means "not an admin".
 */
const fetchAdmin = async <T>(
  path: string,
  field: string,
  fallback: string,
): Promise<T> => {
  const response = await fetch(path);

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  if (!response.ok) {
    throw new Error(fallback);
  }

  const data = (await response.json()) as Record<string, T>;
  return data[field];
};

/** Every account, newest first. Shared by Overview, Users, Plans and System. */
export const useAdminUsersQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<AdminUserAccount[]>(
        "/api/admin/users",
        "accounts",
        "Unable to load accounts.",
      ),
    queryKey: queryKeys.admin.users(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/**
 * One account's profile and feedback.
 *
 * @param uid - The account to load.
 */
export const useAdminUserQuery = (uid: string) =>
  useQuery({
    queryFn: () =>
      fetchAdmin<AdminUserDetail>(
        `/api/admin/users/${encodeURIComponent(uid)}`,
        "user",
        "Unable to load this account.",
      ),
    queryKey: queryKeys.admin.user(uid),
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: ADMIN_STALE_MS,
  });

/** Every feedback submission, most recent first. */
export const useAdminFeedbackQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<FeedbackEntry[]>(
        "/api/admin/feedback",
        "feedback",
        "Unable to load feedback.",
      ),
    queryKey: queryKeys.admin.feedback(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/** Every newsletter subscriber, newest first. */
export const useAdminNewsletterQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<NewsletterSubscriber[]>(
        "/api/admin/newsletter",
        "subscribers",
        "Unable to load subscribers.",
      ),
    queryKey: queryKeys.admin.newsletter(),
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: ADMIN_STALE_MS,
  });

/** Flags, configuration checks, version and administrators. */
export const useAdminSystemQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<AdminSystemStatus>(
        "/api/admin/system",
        "system",
        "Unable to load system status.",
      ),
    queryKey: queryKeys.admin.system(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/**
 * Sends a JSON body to an `/api/admin` route and returns one field of the reply.
 *
 * @throws `UnauthorizedError` on 401.
 * @throws An `Error` carrying the route's own user-safe message (or `fallback`)
 *   otherwise, so a 409 such as "already sent" reaches the toast as written.
 */
const writeAdmin = async <T>(
  path: string,
  method: "POST" | "PUT",
  body: unknown,
  field: string,
  fallback: string,
): Promise<T> => {
  const response = await fetch(path, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    method,
  });

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;

  if (!response.ok) {
    throw new Error(typeof data.error === "string" ? data.error : fallback);
  }

  return data[field] as T;
};

/** Every invoice run, most recently saved first. */
export const useAdminInvoiceRunsQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<InvoiceRun[]>(
        "/api/admin/invoices",
        "runs",
        "Unable to load invoice runs.",
      ),
    queryKey: queryKeys.admin.invoiceRuns(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/**
 * Every invoice emailed, newest first, or one account's when `uid` is given.
 * The billing history payments are checked against by hand.
 */
export const useAdminInvoiceHistoryQuery = (uid?: string) =>
  useQuery({
    queryFn: () =>
      fetchAdmin<InvoiceRecord[]>(
        uid
          ? `/api/admin/invoices/history?uid=${encodeURIComponent(uid)}`
          : "/api/admin/invoices/history",
        "invoices",
        "Unable to load invoices.",
      ),
    queryKey: queryKeys.admin.invoiceHistory(uid),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/** One invoice run for its editor. Not fetched for `"new"`. */
export const useAdminInvoiceRunQuery = (id: string) =>
  useQuery({
    enabled: id !== "new",
    queryFn: () =>
      fetchAdmin<InvoiceRun>(
        `/api/admin/invoices/${encodeURIComponent(id)}`,
        "run",
        "Unable to load this invoice run.",
      ),
    queryKey: queryKeys.admin.invoiceRun(id),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });

/**
 * Creates a run (no `id`) or saves one, then refreshes the list and that run.
 *
 * @returns The run as stored, with its server-made ID.
 */
export const useSaveInvoiceRunMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: InvoiceRunInput }) =>
      id
        ? writeAdmin<InvoiceRun>(
            `/api/admin/invoices/${encodeURIComponent(id)}`,
            "PUT",
            input,
            "run",
            "Unable to save this invoice run.",
          )
        : writeAdmin<InvoiceRun>(
            "/api/admin/invoices",
            "POST",
            input,
            "run",
            "Unable to save this invoice run.",
          ),
    onSuccess: (run) => {
      queryClient.setQueryData(queryKeys.admin.invoiceRun(run.id), run);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.admin.invoiceRuns(),
      });
    },
  });
};

/** Which invoice to mark, and how. */
export type InvoicePaymentInput = {
  /** Optional reference, kept only when marking paid. */
  note?: string;
  paid: boolean;
  record: Pick<InvoiceRecord, "issueDay" | "runId" | "uid">;
};

/**
 * Marks a sent invoice paid or unpaid (`PUT .../sends/{sendId}/payment`),
 * then refreshes every invoice list, which all live under `invoiceRuns()`.
 */
export const useSetInvoicePaymentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ note = "", paid, record }: InvoicePaymentInput) =>
      writeAdmin<InvoiceRecord>(
        `/api/admin/invoices/${encodeURIComponent(record.runId)}/sends/${encodeURIComponent(`${record.issueDay}_${record.uid}`)}/payment`,
        "PUT",
        paid ? { note, paid } : { paid },
        "invoice",
        "Unable to update this invoice.",
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.admin.invoiceRuns(),
      });
    },
  });
};

/** Sends a published send-now run today, then refreshes the list and that run. */
export const useSendInvoiceRunMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      writeAdmin<InvoiceSendSummary>(
        `/api/admin/invoices/${encodeURIComponent(id)}/send`,
        "POST",
        undefined,
        "summary",
        "Unable to send these invoices.",
      ),
    onSuccess: (_summary, id) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.admin.invoiceRuns(),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.admin.invoiceRun(id),
      });
    },
  });
};
