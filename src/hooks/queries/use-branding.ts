import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/http/api-fetch";
import { queryKeys } from "@/lib/query/keys";
import { UnauthorizedError } from "@/lib/query/unauthorized-error";
import type { AccountBranding } from "@/types/branding";

const fetchBranding = async (): Promise<AccountBranding> => {
  const response = await apiFetch("/api/branding");

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  if (!response.ok) {
    throw new Error("Unable to load your logo.");
  }

  const data = (await response.json()) as { branding: AccountBranding };
  return data.branding;
};

/**
 * The signed-in user's logo settings: the logo new documents get.
 *
 * Used to preview a new draft with the logo it will be created with, and by
 * Settings. Pass `enabled: brandingEnabled` (and any narrower condition), so
 * nothing is fetched while branding is off: the route answers `404` then.
 */
export const useBrandingQuery = ({
  enabled = true,
}: { enabled?: boolean } = {}) =>
  useQuery({
    enabled,
    queryKey: queryKeys.branding.all(),
    queryFn: fetchBranding,
    // Changed only by this user's own uploads, which refresh the cache; skip focus refetches.
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });
