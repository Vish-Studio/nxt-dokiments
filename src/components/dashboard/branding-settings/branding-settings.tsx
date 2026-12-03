"use client";

import { useState } from "react";

import { LogoCard } from "@/components/dashboard/logo-card/logo-card";
import {
  LogoRequestError,
  useBrandingQuery,
  useRemoveLogoMutation,
  useUploadLogoMutation,
} from "@/hooks/queries/use-branding";
import {
  logoCardState,
  type LogoCardAlert,
} from "@/lib/branding/logo-card-state";
import { useToastStore } from "@/stores/toast-store";

const alertFrom = (
  error: unknown,
  fallback: "removeFailed" | "uploadFailed",
): LogoCardAlert =>
  error instanceof LogoRequestError ? error.alert : { kind: fallback };

/**
 * The Settings > Branding section: loads the account's logo, uploads,
 * replaces and removes it, and tells the user how it went. Successes are
 * toasts; refusals and failures are the Logo card's inline alert, and
 * **Try again** repeats the same request (the same file for an upload).
 */
export const BrandingSettings = () => {
  const query = useBrandingQuery();
  const upload = useUploadLogoMutation();
  const remove = useRemoveLogoMutation();
  const showToast = useToastStore((state) => state.showToast);
  const [alert, setAlert] = useState<LogoCardAlert | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const { alert: shownAlert, view } = logoCardState({
    alert,
    branding: query.data,
    isLoadError: query.isError,
    isUploading: upload.isPending,
  });

  const startUpload = (file: File) => {
    const isReplacing = Boolean(query.data?.logo);

    setAlert(null);
    setLastFile(file);
    upload.mutate(file, {
      onError: (error) => setAlert(alertFrom(error, "uploadFailed")),
      onSuccess: () =>
        showToast({
          message: isReplacing
            ? "Logo replaced. New documents will show the new one."
            : "Logo saved. New documents will show it.",
          tone: "success",
        }),
    });
  };
  const removeLogo = () => {
    setAlert(null);

    return remove.mutateAsync().then(
      () => showToast({ message: "Logo removed.", tone: "success" }),
      (error: unknown) => setAlert(alertFrom(error, "removeFailed")),
    );
  };
  const retry = () => {
    if (shownAlert?.kind === "loadFailed") void query.refetch();
    if (shownAlert?.kind === "removeFailed") void removeLogo();
    if (shownAlert?.kind === "uploadFailed" && lastFile) startUpload(lastFile);
  };

  return (
    <div className="branding-settings grid gap-6">
      <LogoCard
        alert={shownAlert}
        branding={query.data}
        isRemoving={remove.isPending}
        onPick={() => setAlert(null)}
        onRefuse={(refusal) => setAlert({ kind: "refusal", refusal })}
        onRemove={removeLogo}
        onRetry={retry}
        onUpload={startUpload}
        progress={upload.progress}
        uploadingFileName={lastFile?.name}
        view={view}
      />
    </div>
  );
};

export default BrandingSettings;
