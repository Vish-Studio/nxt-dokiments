"use client";

import { ImageSquareIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useState, type DragEvent, type Ref } from "react";

import { Button } from "@/components/commons/button/button";
import { iconSize } from "@/lib/icons";
import { cn } from "@/lib/utils";

export interface LogoDropZoneProps {
  /** The Upload logo button, so the card can move focus to it. */
  buttonRef?: Ref<HTMLButtonElement>;
  /** The file being uploaded, while {@link LogoDropZoneProps.isUploading}. */
  fileName?: string;
  /** The first upload is running: shows its progress and disables the button. */
  isUploading?: boolean;
  /** Opens the file picker. The button is the keyboard and touch path. */
  onChoose: () => void;
  /** A file dropped on the zone (a desktop extra). */
  onFile: (file: File) => void;
  /** Upload progress, 0 to 100. */
  progress?: number;
}

const acceptedLine =
  "PNG, JPEG or WebP. Up to 1 MB and 2,000 px on the longest side.";

/**
 * Where a first logo is added: a dashed zone that takes a dropped file, with
 * **Upload logo** to pick one. While the upload runs it shows the file name
 * and its progress instead.
 */
export const LogoDropZone = ({
  buttonRef,
  fileName,
  isUploading = false,
  onChoose,
  onFile,
  progress = 0,
}: LogoDropZoneProps) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (isUploading) return;
    event.preventDefault();
    setIsDragOver(true);
  };
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files[0];
    if (file && !isUploading) onFile(file);
  };

  return (
    <div
      aria-busy={isUploading || undefined}
      className={cn(
        "logo-drop-zone flex flex-col items-center rounded-box border-2 border-dashed border-steel-mist bg-base-200/60 px-4 py-6 text-center transition-colors motion-reduce:transition-none sm:px-6 sm:py-8",
        isDragOver && "border-nox-noir bg-base-200",
      )}
      data-drag-over={isDragOver || undefined}
      onDragLeave={() => setIsDragOver(false)}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <span className="grid size-12 place-items-center rounded-field border border-steel-mist bg-base-100 text-nox-noir">
        <ImageSquareIcon
          aria-hidden
          size={iconSize.feature}
          weight="bold"
        />
      </span>
      {isUploading ? (
        <>
          <p className="mt-4 max-w-full truncate text-sm font-semibold text-nox-noir">
            {fileName}
          </p>
          <progress
            aria-label="Uploading logo"
            className="progress progress-primary mt-3 h-1.5 w-full max-w-80"
            max={100}
            value={progress}
          />
          <p
            aria-hidden
            className="mt-2 text-xs text-nox-noir/70 tabular-nums"
          >
            {progress}%
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 hidden font-title text-base font-bold text-nox-noir sm:block">
            Drop your logo here
          </p>
          <p className="mt-1 hidden text-sm text-nox-noir/60 sm:block">
            or choose a file from your computer
          </p>
        </>
      )}
      {/* aria-disabled rather than disabled while uploading, so a keyboard
          user's focus stays on the button instead of falling to the page. */}
      <Button
        aria-disabled={isUploading || undefined}
        className={cn("mt-4 w-full sm:w-auto", isUploading && "btn-disabled")}
        icon={
          isUploading ? undefined : (
            <UploadSimpleIcon
              aria-hidden
              size={iconSize.control}
              weight="bold"
            />
          )
        }
        iconPosition="left"
        onClick={isUploading ? undefined : onChoose}
        ref={buttonRef}
        size="sm"
        variant="primary"
      >
        {isUploading ? `Uploading… ${progress}%` : "Upload logo"}
      </Button>
      <p className="mt-3 text-xs text-nox-noir/70">{acceptedLine}</p>
    </div>
  );
};

export default LogoDropZone;
