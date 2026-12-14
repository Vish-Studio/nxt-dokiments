import Link from "next/link";

import { toAnalyticsAttributes } from "@/lib/analytics/events";
import { cn } from "@/lib/utils";

export interface SignInPromptProps {
  className?: string;
  /** Closes a surrounding drawer or menu when the link is followed. */
  onClick?: () => void;
  /** Identifies this instance in the `cta_click` analytics event. */
  placement: string;
  /** `dark` for text on a noir surface. */
  tone?: "light" | "dark";
}

/**
 * The quiet way in for returning users, shown under a "Try for free" button.
 * It is deliberately a text link, so sign-up stays the only button competing
 * for attention.
 */
export const SignInPrompt = ({
  className,
  onClick,
  placement,
  tone = "light",
}: SignInPromptProps) => (
  <p
    className={cn(
      "sign-in-prompt text-sm",
      tone === "dark" ? "text-white/65" : "text-nox-noir/70",
      className,
    )}
  >
    Already have an account?{" "}
    <Link
      className={cn(
        "font-bold underline underline-offset-4",
        tone === "dark" ? "text-white" : "text-nox-noir",
      )}
      href="/sign-in"
      onClick={onClick}
      {...toAnalyticsAttributes({
        event: "cta_click",
        params: { placement },
      })}
    >
      Sign in
    </Link>
  </p>
);
