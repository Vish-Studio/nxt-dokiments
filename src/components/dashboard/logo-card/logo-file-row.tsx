import { TrashIcon, UploadSimpleIcon } from "@phosphor-icons/react";

import { Button } from "@/components/commons/button/button";
import { iconSize } from "@/lib/icons";

export interface LogoFileRowProps {
  /** The facts line, from `formatLogoFacts`. */
  facts: string;
  /** The stored file's name, or the new file's while a replace runs. */
  fileName: string;
  /** A replace is running: both buttons are disabled. */
  isReplacing?: boolean;
  onRemove: () => void;
  onReplace: () => void;
  /** Upload progress while replacing, 0 to 100. */
  progress?: number;
}

/** The logo's file name and facts, with **Replace logo** and **Remove**. */
export const LogoFileRow = ({
  facts,
  fileName,
  isReplacing = false,
  onRemove,
  onReplace,
  progress = 0,
}: LogoFileRowProps) => (
  <div className="logo-file-row flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-nox-noir">{fileName}</p>
      <p className="mt-0.5 text-xs text-nox-noir/60 tabular-nums">
        {isReplacing ? `Uploading new logo… ${progress}%` : facts}
      </p>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:flex sm:shrink-0">
      <Button
        disabled={isReplacing}
        icon={
          isReplacing ? undefined : (
            <UploadSimpleIcon
              aria-hidden
              size={iconSize.control}
              weight="bold"
            />
          )
        }
        iconPosition="left"
        onClick={onReplace}
        size="sm"
        variant="outline"
      >
        {isReplacing ? `Uploading… ${progress}%` : "Replace logo"}
      </Button>
      <Button
        disabled={isReplacing}
        icon={
          <TrashIcon
            aria-hidden
            size={iconSize.control}
            weight="bold"
          />
        }
        iconPosition="left"
        onClick={onRemove}
        size="sm"
        variant="danger-outline"
      >
        Remove
      </Button>
    </div>
  </div>
);

export default LogoFileRow;
