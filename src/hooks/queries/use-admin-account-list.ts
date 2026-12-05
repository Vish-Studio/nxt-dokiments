import { type InfiniteData, useInfiniteQuery } from "@tanstack/react-query";

import { ADMIN_STALE_MS, fetchAdmin } from "@/hooks/queries/admin-fetch";
import { queryKeys } from "@/lib/query/keys";
import type { AdminAccountCursor, AdminAccountPage } from "@/types/admin";

/**
 * The Users list, newest account first, 50 at a time. Call `fetchNextPage` to
 * load older accounts while `hasNextPage` is true. The first page carries
 * `total`, every account counted by Firestore.
 */
export const useAdminAccountListQuery = () =>
  useInfiniteQuery<
    AdminAccountPage,
    Error,
    InfiniteData<AdminAccountPage, AdminAccountCursor | undefined>,
    readonly string[],
    AdminAccountCursor | undefined
  >({
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) =>
      fetchAdmin<AdminAccountPage>(
        pageParam === undefined
          ? "/api/admin/account-list"
          : `/api/admin/account-list?afterCreatedAt=${encodeURIComponent(pageParam.createdAt)}&afterUid=${encodeURIComponent(pageParam.uid)}`,
        "page",
        "Unable to load accounts.",
      ),
    queryKey: queryKeys.admin.accountList(),
    refetchOnWindowFocus: false,
    staleTime: ADMIN_STALE_MS,
  });
