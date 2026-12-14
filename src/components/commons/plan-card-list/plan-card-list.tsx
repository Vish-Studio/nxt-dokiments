import type { CSSProperties } from "react";

import { Carousel } from "@/components/commons/carousel/carousel";
import {
  PlanCard,
  type PlanCardAction,
} from "@/components/commons/plan-card/plan-card";
import type { PlanPricing } from "@/lib/subscription/plans";
import { cn } from "@/lib/utils";

export interface PlanCardListProps {
  /** The button on each card; each surface decides where it leads. */
  actionFor: (plan: PlanPricing) => PlanCardAction;
  /** A dark tag beside the name, such as "Current plan". */
  badgeFor?: (plan: PlanPricing) => string | undefined;
  className?: string;
  /**
   * - `carousel`: swipes on phones, one row from `lg` (the website).
   * - `grid`: two columns from `md`, four from `2xl`, so cards never squeeze
   *   beside the dashboard sidebar.
   */
  layout?: "carousel" | "grid";
  /** The cards to show, in order. Pass only the visible ones. */
  plans: PlanPricing[];
  /** Fades each card in on scroll, one after another (`.website-reveal`). */
  reveal?: boolean;
}

/**
 * The row of plan cards: the same {@link PlanCard}s on the website, the
 * Subscription page and the admin preview, so a plan looks the same
 * everywhere. Each surface passes only what differs: the buttons and tags.
 */
export const PlanCardList = ({
  actionFor,
  badgeFor,
  className,
  layout = "grid",
  plans,
  reveal = false,
}: PlanCardListProps) => {
  const cards = plans.map((plan, index) => (
    <PlanCard
      action={actionFor(plan)}
      badge={badgeFor?.(plan)}
      className={cn("h-full w-full", reveal && "website-reveal")}
      description={plan.description}
      features={plan.features}
      highlight={plan.highlight}
      key={plan.id}
      name={plan.name}
      period={plan.period}
      price={plan.price}
      pricePrefix={plan.pricePrefix}
      style={
        reveal
          ? ({ "--reveal-delay": `${index * 100}ms` } as CSSProperties)
          : undefined
      }
      variant={plan.variant}
    />
  ));

  if (layout === "carousel") {
    return (
      <Carousel
        ariaLabel="Pricing plans"
        className={cn("plan-card-list", className)}
      >
        {cards.map((card) => (
          <div
            className="flex min-w-0 shrink-0 basis-[88%] sm:basis-[48%] lg:basis-0 lg:flex-1"
            key={card.key}
          >
            {card}
          </div>
        ))}
      </Carousel>
    );
  }

  return (
    <div
      className={cn(
        "plan-card-list grid gap-4 md:grid-cols-2 2xl:grid-cols-4",
        className,
      )}
    >
      {cards}
    </div>
  );
};
