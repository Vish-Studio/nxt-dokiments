import { useQuery } from "@tanstack/react-query";

import { ADMIN_STALE_MS, fetchAdmin } from "@/hooks/queries/admin-fetch";
import { queryKeys } from "@/lib/query/keys";
import type {
  AdminSystemStatus,
  AdminUserDetail,
  NewsletterSummary,
} from "@/types/admin";
import type { FeedbackEntry } from "@/types/feedback";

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

/** Every newsletter subscriber, newest first, and how many also have an account. */
export const useAdminNewsletterQuery = () =>
  useQuery({
    queryFn: () =>
      fetchAdmin<NewsletterSummary>(
        "/api/admin/newsletter",
        "newsletter",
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
