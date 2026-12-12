import type { Icon } from "@phosphor-icons/react";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";

import { LinkButton } from "@/components/commons/link-button/link-button";
import { cn } from "@/lib/utils";

export interface AudiencePanelProps {
  /** Background token for the panel, e.g. `bg-play-pink`. */
  accent: string;
  className?: string;
  description: string;
  href: string;
  icon: Icon;
  label: string;
  linkLabel: string;
  /** Two or three short points, shown with checks. */
  points: string[];
  title: string;
  /** Documents for the lower right (phones: under the text). Decorative. */
  visual: ReactNode;
}

/**
 * One half of "Who it's for": a large coloured panel with the audience, a
 * headline, a few points and a link on the left, and real documents rising
 * from the bottom-right corner. Below `lg` the documents sit under the text.
 */
export const AudiencePanel = ({
  accent,
  className,
  description,
  href,
  icon: IconComponent,
  label,
  linkLabel,
  points,
  title,
  visual,
}: AudiencePanelProps) => (
  <article
    className={cn(
      "audience-panel website-card-reveal relative flex flex-col overflow-hidden rounded-box p-8 text-nox-noir sm:p-10 lg:min-h-136 lg:p-12",
      accent,
      className,
    )}
  >
    <div className="relative z-10 lg:max-w-[58%]">
      <p className="inline-flex items-center gap-2 rounded-field bg-white px-3 py-1.5 font-title text-sm font-bold">
        <IconComponent
          aria-hidden
          size={18}
          weight="bold"
        />
        {label}
      </p>
      <h3 className="mt-6 font-title text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
        {title}
      </h3>
      <p className="mt-4 text-base leading-7 text-nox-noir/72">{description}</p>
      <ul className="mt-6 grid gap-2.5">
        {points.map((point) => (
          <li
            className="flex items-start gap-2.5 text-base font-medium leading-6"
            key={point}
          >
            <CheckCircle
              aria-hidden
              className="mt-0.5 shrink-0"
              size={20}
              weight="fill"
            />
            {point}
          </li>
        ))}
      </ul>
      <LinkButton
        className="mt-8"
        href={href}
        variant="primary"
      >
        {linkLabel}
      </LinkButton>
    </div>

    <div
      aria-hidden
      className="relative mt-10 h-64 sm:h-72 lg:absolute lg:bottom-0 lg:right-0 lg:mt-0 lg:h-[88%] lg:w-[46%]"
      inert
    >
      {visual}
    </div>
  </article>
);
