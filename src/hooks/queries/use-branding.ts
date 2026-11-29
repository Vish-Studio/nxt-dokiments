import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { LogoCardAlert } from "@/lib/branding/logo-card-state";
import { parseLogoRefusal } from "@/lib/branding/logo-refusal";
import { apiFetch } from "@/lib/http/api-fetch";
import { apiUpload } from "@/lib/http/api-upload";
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

/**
 * Why a logo upload or remove failed, as the alert the Logo card shows.
 * Thrown by the branding mutations; never contains server error text.
 */
export class LogoRequestError extends Error {
  constructor(readonly alert: LogoCardAlert) {
    super(alert.kind);
    this.name = "LogoRequestError";
  }
}

/**
 * Uploads a new logo for new documents, replacing any logo the account has.
 * Run the browser check (`checkLogoFile`) first, so a file that can't be
 * used is refused before anything is sent.
 *
 * On success the branding query holds the new logo. On failure it throws a
 * {@link LogoRequestError} whose alert says what happened (the server's
 * refusal, too many uploads, or a failed upload) and the logo is unchanged.
 *
 * @returns The mutation, plus `progress` (0 to 100) for the running upload.
 */
export const useUploadLogoMutation = () => {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState(0);

  const mutation = useMutation({
    mutationFn: async (file: File): Promise<AccountBranding> => {
      const body = new FormData();
      body.append("file", file);
      setProgress(0);

      let response;
      try {
        response = await apiUpload("/api/branding/logo", {
          body,
          method: "PUT",
          onProgress: setProgress,
        });
      } catch {
        throw new LogoRequestError({ kind: "uploadFailed" });
      }

      if (response.status === 401) throw new UnauthorizedError();
      if ([413, 415, 422].includes(response.status)) {
        throw new LogoRequestError({
          kind: "refusal",
          refusal: parseLogoRefusal(await response.json()),
        });
      }
      if (response.status === 429) {
        throw new LogoRequestError({ kind: "rateLimited" });
      }
      if (!response.ok) throw new LogoRequestError({ kind: "uploadFailed" });

      return ((await response.json()) as { branding: AccountBranding })
        .branding;
    },
    onSuccess: (branding) => {
      queryClient.setQueryData(queryKeys.branding.all(), branding);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.branding.all(),
      });
    },
  });

  return { ...mutation, progress };
};

/**
 * Stops new documents getting a logo. Documents that already have one keep
 * it, and the file itself is never deleted.
 *
 * On failure it throws a {@link LogoRequestError} with the `removeFailed`
 * alert, and the logo is unchanged.
 */
export const useRemoveLogoMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<AccountBranding> => {
      let response;
      try {
        response = await apiFetch("/api/branding/logo", { method: "DELETE" });
      } catch {
        throw new LogoRequestError({ kind: "removeFailed" });
      }

      if (response.status === 401) throw new UnauthorizedError();
      if (!response.ok) throw new LogoRequestError({ kind: "removeFailed" });

      return ((await response.json()) as { branding: AccountBranding })
        .branding;
    },
    onSuccess: (branding) => {
      queryClient.setQueryData(queryKeys.branding.all(), branding);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.branding.all(),
      });
    },
  });
};
