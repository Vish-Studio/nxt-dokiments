import { TrashIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import type { Ref } from "react";

import { Button } from "@/components/commons/button/button";
import { iconSize } from "@/lib/icons";
import { cn } from "@/lib/utils";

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
  /** The Remove button, so the card can move focus to it. */
  removeRef?: Ref<HTMLButtonElement>;
  /** The Replace logo button, so the card can move focus to it. */
  replaceRef?: Ref<HTMLButtonElement>;
}

/**
 * The logo's file name and facts, with **Replace logo** and **Remove**.
 *
 * While a replace runs both buttons are `aria-disabled` rather than
 * `disabled`, so a keyboard user's focus stays where it was.
 */
export const LogoFileRow = ({
  facts,
  fileName,
  isReplacing = false,
  onRemove,
  onReplace,
  progress = 0,
  removeRef,
  replaceRef,
}: LogoFileRowProps) => (
  <div className="logo-file-row flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-nox-noir">{fileName}</p>
      <p className="mt-0.5 text-xs text-nox-noir/60 tabular-nums">
        {isReplacing ? `Uploading new logo… ${progress}%` : facts}
      </p>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:flex sm:shrink-0">
      {/* Narrower padding on phones, so Replace logo fits half a 360 px row. */}
      <Button
        aria-disabled={isReplacing || undefined}
        className={cn("max-sm:px-3!", isReplacing && "btn-disabled")}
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
        onClick={isReplacing ? undefined : onReplace}
        ref={replaceRef}
        size="sm"
        variant="outline"
      >
        {isReplacing ? `Uploading… ${progress}%` : "Replace logo"}
      </Button>
      <Button
        aria-disabled={isReplacing || undefined}
        className={cn("max-sm:px-3!", isReplacing && "btn-disabled")}
        icon={
          <TrashIcon
            aria-hidden
            size={iconSize.control}
            weight="bold"
          />
        }
        iconPosition="left"
        onClick={isReplacing ? undefined : onRemove}
        ref={removeRef}
        size="sm"
        variant="danger-outline"
      >
        Remove
      </Button>
    </div>
  </div>
);

export default LogoFileRow;
