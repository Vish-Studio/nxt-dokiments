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
        <div className="flex flex-col items-center gap-3 lg:items-start">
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
          <p className="text-sm text-nox-noir/70">
            Free plan. No credit card needed.
          </p>
          <SignInPrompt placement="hero_sign_in" />
        </div>
      )}
    </div>
  );
};
