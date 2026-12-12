import type { Icon } from "@phosphor-icons/react";

import { BentoCell } from "@/components/website/bento-cell/bento-cell";
import { SectionHeading } from "@/components/website/section-heading/section-heading";

export interface AudienceBenefit {
  /** Background token for the cell, e.g. `bg-play-teal`. */
  accent: string;
  description: string;
  icon: Icon;
  title: string;
}

export interface AudienceBenefitsProps {
  benefits: AudienceBenefit[];
  description: string;
  eyebrow: string;
  highlight: string;
  title: string;
}

/**
 * "What it does for you" for an audience page: a heading over a grid of
 * coloured bento cells, one per benefit. Used by For students and For
 * companies so both read the same way.
 */
export const AudienceBenefits = ({
  benefits,
  description,
  eyebrow,
  highlight,
  title,
}: AudienceBenefitsProps) => (
  <section className="audience-benefits bg-white px-5 py-24 text-nox-noir sm:px-8 lg:px-10">
    <div className="mx-auto max-w-8xl">
      <SectionHeading
        align="center"
        description={description}
        eyebrow={eyebrow}
        highlight={highlight}
        title={title}
      />

      <div className="website-stagger mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {benefits.map((benefit) => (
          <BentoCell
            accent={benefit.accent}
            description={benefit.description}
            icon={benefit.icon}
            key={benefit.title}
            title={benefit.title}
          />
        ))}
      </div>
    </div>
  </section>
);
