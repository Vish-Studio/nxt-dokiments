"use client";

import { ImageSquareIcon, TrashIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { ConfirmDialog } from "@/components/commons/confirm-dialog/confirm-dialog";
import { SettingsCard } from "@/components/dashboard/settings-card/settings-card";
import type {
  LogoCardAlert,
  LogoCardView,
} from "@/lib/branding/logo-card-state";
import { formatLogoFacts } from "@/lib/branding/logo-facts";
import {
  checkLogoFile,
  LOGO_MAX_BYTES,
  type LogoRefusal,
} from "@/lib/branding/logo-file";
import type { AccountBranding } from "@/types/branding";

import { LogoAlert } from "./logo-alert";
import { LogoCardNote } from "./logo-card-note";
import { LogoCardSkeleton } from "./logo-card-skeleton";
import { LogoDropZone } from "./logo-drop-zone";
import { LogoFileRow } from "./logo-file-row";
import { LogoPreviewStrip } from "./logo-preview-strip";

export interface LogoCardProps {
  /** The alert to show, from `logoCardState`. */
  alert: LogoCardAlert | null;
  /** The account's branding; only read once loaded. */
  branding?: AccountBranding;
  /** The remove request is running: the dialog's button reads "Removing…". */
  isRemoving?: boolean;
  /** Called when the user picks or drops a file, before it is checked; clears the alert. */
  onPick?: () => void;
  /** A picked file the browser refused; nothing was sent. */
  onRefuse: (refusal: LogoRefusal) => void;
  /**
   * The user confirmed removing the logo. The dialog stays open, with
   * "Removing…", until the returned promise settles.
   */
  onRemove: () => Promise<unknown>;
  /** **Try again** on a failed upload or remove. */
  onRetry?: () => void;
  /** A picked file that passed the browser's checks. */
  onUpload: (file: File) => void;
  /** Upload progress, 0 to 100. */
  progress?: number;
  /** The file being uploaded, while uploading or replacing. */
  uploadingFileName?: string;
  /** What the card shows, from `logoCardState`. */
  view: LogoCardView;
}

/**
 * The Settings > Branding Logo card in every state: loading, the drop zone,
 * uploading, the light and dark previews with the file facts, replacing, and
 * the remove confirmation. Presentational: the state comes in as props.
 *
 * A picked or dropped file is checked in the browser (type, size, pixels)
 * before {@link LogoCardProps.onUpload} is called, so a file that can't be
 * used is refused at once and never sent.
 */
export const LogoCard = ({
  alert,
  branding,
  isRemoving = false,
  onPick,
  onRefuse,
  onRemove,
  onRetry,
  onUpload,
  progress = 0,
  uploadingFileName,
  view,
}: LogoCardProps) => {
  const input = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const replaceButton = useRef<HTMLButtonElement>(null);
  const retryButton = useRef<HTMLButtonElement>(null);
  // Set once the user has focused anything in the card or its dialog, so
  // focus is only ever moved in answer to what they did, never on load.
  const hasFocused = useRef(false);
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);
  const logo = branding?.logo;
  const isBusy = view === "uploading" || view === "replacing";

  const handleFile = async (file: File) => {
    onPick?.();
    // A file over the limit is refused on its size alone, without reading it.
    const bytes =
      file.size > LOGO_MAX_BYTES
        ? new Uint8Array()
        : new Uint8Array(await file.arrayBuffer());
    const check = checkLogoFile({ bytes, size: file.size });

    if (check.ok) onUpload(file);
    else onRefuse(check.refusal);
  };
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so picking the same file again still fires a change.
    event.target.value = "";
    if (file) void handleFile(file);
  };
  const choose = () => {
    if (!isBusy) input.current?.click();
  };
  const retryable =
    alert?.kind === "loadFailed" ||
    alert?.kind === "removeFailed" ||
    alert?.kind === "uploadFailed";

  // When an action removes the control that had focus (Upload logo once the
  // previews show, Remove once the logo is gone, Try again once it retries),
  // focus would fall to the page. Put it on the card's next control instead.
  // A frame later, so a closing dialog has restored focus first.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;

      if (!hasFocused.current) return;
      // The hidden file input never keeps focus: it is not a control.
      if (
        active &&
        active !== document.body &&
        active !== input.current &&
        active.isConnected
      ) {
        return;
      }

      (
        retryButton.current ??
        uploadButton.current ??
        replaceButton.current
      )?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [alert?.kind, isConfirmingRemove, view]);

  return (
    <div
      className="logo-card-root contents"
      onFocus={() => {
        hasFocused.current = true;
      }}
    >
      <SettingsCard
        description="Shown at the top right of every new document, its PDF and the copy you share."
        icon={ImageSquareIcon}
        title="Logo"
        tone="pink"
      >
        <div className="logo-card grid gap-4">
          <input
            accept="image/png,image/jpeg,image/webp"
            aria-hidden
            className="sr-only"
            data-testid="logo-file-input"
            onChange={handleChange}
            ref={input}
            tabIndex={-1}
            type="file"
          />

          {view === "loading" && !alert ? <LogoCardSkeleton /> : null}

          {view === "empty" || view === "uploading" ? (
            <LogoDropZone
              buttonRef={uploadButton}
              fileName={uploadingFileName}
              isUploading={view === "uploading"}
              onChoose={choose}
              onFile={(file) => void handleFile(file)}
              progress={progress}
            />
          ) : null}

          {(view === "hasLogo" || view === "replacing") && logo ? (
            <div className="grid gap-3">
              <div
                aria-busy={view === "replacing" || undefined}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <LogoPreviewStrip
                  isDimmed={view === "replacing"}
                  logo={logo}
                  tone="light"
                />
                <LogoPreviewStrip
                  isDimmed={view === "replacing"}
                  logo={logo}
                  tone="dark"
                />
              </div>
              {view === "replacing" ? (
                <progress
                  aria-label="Uploading new logo"
                  className="progress progress-primary h-1.5 w-full"
                  max={100}
                  value={progress}
                />
              ) : null}
            </div>
          ) : null}

          {alert ? (
            <LogoAlert
              alert={alert}
              onRetry={retryable ? onRetry : undefined}
              retryRef={retryButton}
            />
          ) : null}

          {(view === "hasLogo" || view === "replacing") && logo ? (
            <LogoFileRow
              facts={formatLogoFacts(logo, branding?.logoFile)}
              fileName={
                view === "replacing"
                  ? (uploadingFileName ?? "")
                  : (branding?.logoFile?.name ?? "Your logo")
              }
              isReplacing={view === "replacing"}
              onRemove={() => setIsConfirmingRemove(true)}
              onReplace={choose}
              progress={progress}
              replaceRef={replaceButton}
            />
          ) : null}

          <LogoCardNote />

          {/* Always rendered, so screen readers hear the upload start: the
            busy regions above may not announce their own changes. */}
          <p
            className="sr-only"
            role="status"
          >
            {isBusy ? `Uploading ${uploadingFileName ?? "your logo"}` : ""}
          </p>
        </div>

        <ConfirmDialog
          cancelLabel="Cancel"
          confirmLabel={isRemoving ? "Removing…" : "Remove logo"}
          confirmLoading={isRemoving}
          confirmVariant="danger"
          description="New documents won't have a logo. Documents you have already created keep theirs."
          icon={TrashIcon}
          onClose={() => {
            if (!isRemoving) setIsConfirmingRemove(false);
          }}
          onConfirm={() => {
            void onRemove().finally(() => setIsConfirmingRemove(false));
          }}
          open={isConfirmingRemove}
          title="Remove your logo?"
        />
      </SettingsCard>
    </div>
  );
};

export default LogoCard;
