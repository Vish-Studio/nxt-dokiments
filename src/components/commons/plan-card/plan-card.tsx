import { CheckIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { CSSProperties } from "react";

import type { BadgeVariant } from "@/components/commons/badge/badge";
import { Badge } from "@/components/commons/badge/badge";
import type { AnalyticsTrigger } from "@/lib/analytics/events";
import { toAnalyticsAttributes } from "@/lib/analytics/events";
import { cn } from "@/lib/utils";

export type PlanCardVariant = "default" | "featured" | "accent" | "muted";

export type PlanCardAction = {
  analytics?: AnalyticsTrigger;
  disabled?: boolean;
  href?: string;
  label: string;
  onClick?: () => void;
};

export type PlanCardProps = {
  action: PlanCardAction;
  badge?: string;
  className?: string;
  description: string;
  features: string[];
  /**
   * Grey tag beside the name that sets this plan apart, e.g. "Most Popular".
   * Shown before `badge` when both are set.
   */
  highlight?: string;
  name: string;
  period?: string;
  price: string;
  /** Small text before the price, e.g. "Starting from". */
  pricePrefix?: string;
  style?: CSSProperties;
  variant?: PlanCardVariant;
};

type VariantStyle = {
  badge: BadgeVariant;
  card: string;
  check: string;
  cta: string;
  muted: string;
};

const variantStyles: Record<PlanCardVariant, VariantStyle> = {
  default: {
    badge: "noir",
    card: "border-steel-mist bg-base-100 text-nox-noir",
    check: "text-nox-noir",
    cta: "bg-nox-noir text-white hover:bg-nox-noir",
    muted: "text-nox-noir/60",
  },
  accent: {
    badge: "silver",
    card: "border-nox-noir bg-nox-noir text-white",
    check: "text-golden-harvest",
    cta: "bg-golden-harvest text-nox-noir hover:brightness-105",
    muted: "text-white/70",
  },
  featured: {
    badge: "superadmin",
    card: "border-golden-harvest bg-golden-harvest text-nox-noir",
    check: "text-nox-noir",
    cta: "bg-nox-noir text-golden-harvest hover:bg-nox-noir",
    muted: "text-nox-noir/70",
  },
  muted: {
    badge: "noir",
    card: "border-steel-mist bg-steel-mist text-nox-noir",
    check: "text-nox-noir",
    cta: "bg-nox-noir text-white hover:bg-nox-noir",
    muted: "text-nox-noir/70",
  },
};

export const PlanCard = ({
  action,
  badge,
  className,
  description,
  features,
  highlight,
  name,
  period,
  price,
  pricePrefix,
  style,
  variant = "default",
}: PlanCardProps) => {
  const styles = variantStyles[variant];

  const ctaClassName = cn(
    "mt-auto inline-flex w-full items-center justify-center rounded-field px-5 py-3 font-title text-sm font-bold transition disabled:cursor-default disabled:opacity-60",
    styles.cta,
  );

  return (
    <article
      className={cn(
        "flex flex-col rounded-box border p-6",
        styles.card,
        className,
      )}
      style={style}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-title text-lg font-bold">{name}</h3>
        {highlight || badge ? (
          <div className="flex flex-wrap justify-end gap-2">
            {highlight ? <Badge variant="grey">{highlight}</Badge> : null}
            {badge ? <Badge variant={styles.badge}>{badge}</Badge> : null}
          </div>
        ) : null}
      </div>

      <div className="mt-4 font-title text-3xl font-bold">
        {pricePrefix ? (
          <span className={cn("mr-1.5 text-sm font-semibold", styles.muted)}>
            {pricePrefix}
          </span>
        ) : null}
        {price}
        {period ? (
          // Moves to its own line as one piece rather than splitting mid-phrase.
          <span
            className={cn(
              "inline-block text-sm font-semibold whitespace-nowrap",
              styles.muted,
            )}
          >
            {period}
          </span>
        ) : null}
      </div>

      <p className={cn("mt-3 text-sm leading-6", styles.muted)}>
        {description}
      </p>

      <ul className="mt-6 mb-8 grid gap-3">
        {features.map((feature) => (
          <li
            className="flex items-center gap-2.5 text-sm"
            key={feature}
          >
            <CheckIcon
              aria-hidden
              className={cn("shrink-0", styles.check)}
              size={16}
              weight="bold"
            />
            {feature}
          </li>
        ))}
      </ul>

      {action.href ? (
        <Link
          className={ctaClassName}
          href={action.href}
          {...toAnalyticsAttributes(action.analytics)}
        >
          {action.label}
        </Link>
      ) : (
        <button
          className={ctaClassName}
          disabled={action.disabled}
          onClick={action.onClick}
          type="button"
          {...toAnalyticsAttributes(action.analytics)}
        >
          {action.label}
        </button>
      )}
    </article>
  );
};
