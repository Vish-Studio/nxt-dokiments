"use client";

import { ArrowRight } from "@phosphor-icons/react";
import type { CSSProperties } from "react";

import { LinkButton } from "@/components/commons/link-button/link-button";
import { SignInPrompt } from "@/components/website/sign-in-prompt/sign-in-prompt";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

export interface HeroActionsProps {
  className?: string;
  style?: CSSProperties;
}

export const HeroActions = ({ className, style }: HeroActionsProps) => {
  const isAuthenticated = useAuthStore(
    (state) => state.status === "authenticated",
  );

  return (
    <div
      className={cn(
        "hero-actions flex w-full flex-col justify-center gap-3 sm:flex-row lg:justify-start",
        className,
      )}
      style={style}
    >
      {isAuthenticated ? (
        <LinkButton
          className="w-full sm:w-auto"
          href="/dashboard"
          icon={
            <ArrowRight
              aria-hidden
              size={18}
              weight="bold"
            />
          }
          iconMotion="right"
          size="lg"
          variant="primary"
        >
          Go to my dashboard
        </LinkButton>
      ) : (
        // The two notes sit beside the button, one short block instead of three
        // stacked lines; they wrap under it where the column is too narrow.
        <div className="flex w-full flex-col items-center gap-3 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4 lg:justify-start">
          <LinkButton
            analytics={{
              event: "cta_click",
              params: { placement: "hero_sign_up" },
            }}
            className="w-full sm:w-auto"
            href="/sign-up"
            icon={
              <ArrowRight
                aria-hidden
                size={18}
                weight="bold"
              />
            }
            iconMotion="right"
            size="lg"
            variant="primary"
          >
            Try for free
          </LinkButton>
          <div className="space-y-0.5 text-center sm:text-left">
            <p className="text-sm text-nox-noir/70">
              Free plan. No credit card needed.
            </p>
            <SignInPrompt placement="hero_sign_in" />
          </div>
        </div>
      )}
    </div>
  );
};
