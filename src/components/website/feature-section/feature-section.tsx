import { CheckCircle } from "@phosphor-icons/react/dist/ssr";

import { LinkButton } from "@/components/commons/link-button/link-button";
import type { FeatureDetails } from "@/components/website/feature-section/feature-details";
import { FeatureVisual } from "@/components/website/feature-visual/feature-visual";
import { cn } from "@/lib/utils";

export interface FeatureSectionProps {
  details: FeatureDetails;
  /** Anchor id; the header's Features dropdown links to `/features#<id>`. */
  id: string;
  /** Put the picture on the left (desktop) so neighbours alternate. */
  reverse?: boolean;
}

/**
 * One feature on the Features page: an icon tile, a headline, a few plain
 * points and a link on one side, the real product on the other. `scroll-mt-24`
 * keeps the heading clear of the fixed header when a nav link jumps here.
 */
export const FeatureSection = ({
  details,
  id,
  reverse = false,
}: FeatureSectionProps) => {
  const IconComponent = details.icon;

  return (
    <section
      className="feature-section scroll-mt-24 px-5 py-16 sm:px-8 lg:px-10 lg:py-24"
      id={id}
    >
      <div className="mx-auto grid max-w-8xl grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
        <div className={cn("website-reveal", reverse && "lg:order-2")}>
          <span
            className={cn(
              "flex size-14 items-center justify-center rounded-box text-nox-noir",
              details.accent,
            )}
          >
            <IconComponent
              aria-hidden
              size={30}
              weight="duotone"
            />
          </span>
          <h2 className="mt-6 font-title text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {details.title}
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-8 text-nox-noir/68">
            {details.description}
          </p>
          <ul className="mt-6 grid gap-3">
            {details.bullets.map((bullet) => (
              <li
                className="flex items-start gap-3 text-base leading-7 text-nox-noir/80"
                key={bullet}
              >
                <CheckCircle
                  aria-hidden
                  className="mt-1 shrink-0"
                  size={20}
                  weight="fill"
                />
                {bullet}
              </li>
            ))}
          </ul>
          <LinkButton
            className="mt-8"
            href={details.cta.href}
            variant="primary"
          >
            {details.cta.label}
          </LinkButton>
        </div>

        <div className={cn(reverse && "lg:order-1")}>
          <FeatureVisual featureId={id} />
        </div>
      </div>
    </section>
  );
};
