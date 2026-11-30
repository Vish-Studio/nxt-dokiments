import { ArrowClockwiseIcon, WarningCircleIcon } from "@phosphor-icons/react";
import type { Ref } from "react";

import { Button } from "@/components/commons/button/button";
import type { LogoCardAlert } from "@/lib/branding/logo-card-state";
import { logoAlertCopy } from "@/lib/branding/logo-refusal";
import { iconSize } from "@/lib/icons";

export interface LogoAlertProps {
  alert: LogoCardAlert;
  /** Shows **Try again**; pass it for a failed upload or remove. */
  onRetry?: () => void;
  /** The Try again button, so the card can move focus to it. */
  retryRef?: Ref<HTMLButtonElement>;
}

/**
 * The Logo card's inline alert for a refused file or a failed request: a
 * bold line saying what is wrong, then how to fix it. The icon carries the
 * red; the text stays nox-noir. One shows at a time.
 */
export const LogoAlert = ({ alert, onRetry, retryRef }: LogoAlertProps) => {
  const { detail, title } = logoAlertCopy(alert);

  return (
    <div
      className="logo-alert flex items-start gap-3 rounded-field border border-error/40 bg-error/10 px-4 py-3"
      role="alert"
    >
      <WarningCircleIcon
        aria-hidden
        className="mt-0.5 shrink-0 text-error"
        size={iconSize.control}
        weight="bold"
      />
      <div className="min-w-0 text-sm leading-5 text-nox-noir">
        <p className="font-semibold">{title}</p>
        <p className="text-nox-noir/80">{detail}</p>
        {onRetry ? (
          <Button
            className="mt-3 bg-base-100"
            icon={
              <ArrowClockwiseIcon
                aria-hidden
                size={iconSize.control}
                weight="bold"
              />
            }
            iconPosition="left"
            onClick={onRetry}
            ref={retryRef}
            size="sm"
            variant="outline"
          >
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  );
};

export default LogoAlert;
