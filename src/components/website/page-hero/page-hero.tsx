import type { ReactNode } from "react";

import { LinkButton } from "@/components/commons/link-button/link-button";
import { cn } from "@/lib/utils";

export interface PageHeroAction {
  href: string;
  label: string;
}

export interface PageHeroProps {
  className?: string;
  description: string;
  eyebrow: string;
  /** Phrase inside `title` that gets the golden highlighter. */
  highlight?: string;
  primaryAction: PageHeroAction;
  secondaryAction?: PageHeroAction;
  title: string;
  /** An illustration for the right side (a `DeviceBrowser`, say). Decorative. */
  visual?: ReactNode;
}

/**
 * The opening section of every inner page: a nox-noir band with one promise,
 * at most two calls to action and an optional product visual. It sits under
 * the fixed header, so it carries the top padding.
 */
export const PageHero = ({
  className,
  description,
  eyebrow,
  highlight,
  primaryAction,
  secondaryAction,
  title,
  visual,
}: PageHeroProps) => {
  const index = highlight ? title.indexOf(highlight) : -1;
  const hasHighlight = highlight !== undefined && index >= 0;

  return (
    <section
      className={cn(
        "page-hero bg-nox-noir px-5 pb-20 pt-32 text-white sm:px-8 sm:pt-36 lg:px-10 lg:pb-24",
        className,
      )}
    >
      <div
        className={cn(
          "mx-auto grid max-w-8xl gap-12 lg:items-center lg:gap-16",
          visual !== undefined && "lg:grid-cols-[0.9fr_1.1fr]",
        )}
      >
        <div className="website-hero-copy">
          <p className="font-title text-sm font-bold uppercase tracking-wide text-golden-harvest">
            {eyebrow}
          </p>
          <h1 className="mt-4 font-title text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            {hasHighlight ? (
              <>
                {title.slice(0, index)}
                <mark className="box-decoration-clone rounded-md bg-golden-harvest px-2 text-nox-noir">
                  {highlight}
                </mark>
                {title.slice(index + highlight.length)}
              </>
            ) : (
              title
            )}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-white/70">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton
              href={primaryAction.href}
              size="lg"
              variant="accent"
            >
              {primaryAction.label}
            </LinkButton>
            {secondaryAction ? (
              <LinkButton
                href={secondaryAction.href}
                icon={null}
                size="lg"
                variant="outlineDark"
              >
                {secondaryAction.label}
              </LinkButton>
            ) : null}
          </div>
        </div>

        {visual ? (
          <div
            aria-hidden
            className="website-reveal"
            inert
          >
            {visual}
          </div>
        ) : null}
      </div>
    </section>
  );
};
