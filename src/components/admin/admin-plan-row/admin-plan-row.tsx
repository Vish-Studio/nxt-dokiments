"use client";

import {
  ArrowDownIcon,
  ArrowUpIcon,
  CrownSimpleIcon,
  DotsThreeVerticalIcon,
  EyeIcon,
  EyeSlashIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { ButtonIcon } from "@/components/commons/button-icon/button-icon";
import { Dropdown } from "@/components/commons/dropdown/dropdown";
import { DropdownMenuItem } from "@/components/commons/dropdown-menu-item/dropdown-menu-item";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { describePlanKind } from "@/lib/admin/plans/plan-card-options";
import { iconSize } from "@/lib/icons";
import { isCorePlan, type PlanPricing } from "@/lib/subscription/plans";

export interface AdminPlanRowProps {
  /** Turns the arrows and menu off while a save is on its way. */
  disabled?: boolean;
  isFirst: boolean;
  isLast: boolean;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
  onToggleHidden: () => void;
  plan: PlanPricing;
  /** 1-based place in the list, as customers see the cards. */
  position: number;
}

/**
 * One plan card in the admin list: its place (with arrows to move it), name,
 * kind and price, whether customers see it, and Edit plus a ⋮ menu to hide or
 * show it. Only contact packages offer Delete; Free, Silver and Gold can be
 * hidden but never deleted.
 */
export const AdminPlanRow = ({
  disabled = false,
  isFirst,
  isLast,
  onDelete,
  onMove,
  onToggleHidden,
  plan,
  position,
}: AdminPlanRowProps) => (
  <DashboardListRow className="admin-plan-row focus-within:z-30">
    <div className="flex items-center gap-1 sm:col-span-1 sm:flex-col sm:items-start">
      <ButtonIcon
        aria-label={`Move ${plan.name} up`}
        className="size-8 min-h-8"
        disabled={disabled || isFirst}
        icon={
          <ArrowUpIcon
            aria-hidden
            size={iconSize.inline}
            weight="bold"
          />
        }
        onClick={() => onMove(-1)}
        size="sm"
        variant="ghost"
      />
      <span className="w-8 text-center font-title text-sm font-bold">
        {position}
      </span>
      <ButtonIcon
        aria-label={`Move ${plan.name} down`}
        className="size-8 min-h-8"
        disabled={disabled || isLast}
        icon={
          <ArrowDownIcon
            aria-hidden
            size={iconSize.inline}
            weight="bold"
          />
        }
        onClick={() => onMove(1)}
        size="sm"
        variant="ghost"
      />
    </div>

    <span className="min-w-0 sm:col-span-4">
      <span className="block truncate font-title text-sm font-bold text-nox-noir">
        {plan.name}
        {plan.highlight ? (
          <span className="ml-2 font-semibold text-nox-noir/55">
            · {plan.highlight}
          </span>
        ) : null}
      </span>
      <span className="block truncate text-xs text-nox-noir/60">
        {describePlanKind(plan)} · {plan.features.length} features
      </span>
    </span>

    <span className="text-sm font-semibold text-nox-noir sm:col-span-2">
      {plan.pricePrefix ? `${plan.pricePrefix} ` : ""}
      {plan.price}
      {plan.period ? (
        <span className="font-normal text-nox-noir/60"> {plan.period}</span>
      ) : null}
    </span>

    <span className="sm:col-span-2">
      <AdminStatusPill
        label={plan.hidden ? "Hidden" : "Shown"}
        tone={plan.hidden ? "neutral" : "success"}
      />
    </span>

    <div className="flex items-center gap-1 sm:col-span-3 sm:justify-end">
      <LinkButton
        href={`/admin/plans/${plan.id}`}
        size="sm"
        variant="outline"
      >
        Edit
      </LinkButton>
      <Dropdown
        align="end"
        ariaLabel={`More actions for ${plan.name}`}
        buttonClassName="size-8 min-h-8 text-nox-noir hover:bg-base-200"
        disabled={disabled}
        iconTrigger={
          <DotsThreeVerticalIcon
            aria-hidden
            size={iconSize.tile}
            weight="bold"
          />
        }
        iconTriggerShape="square"
        menuClassName="w-56"
        sheetIcon={CrownSimpleIcon}
        sheetTitle={plan.name}
      >
        <DropdownMenuItem
          icon={plan.hidden ? EyeIcon : EyeSlashIcon}
          onClick={onToggleHidden}
        >
          {plan.hidden ? "Show to customers" : "Hide from customers"}
        </DropdownMenuItem>
        {isCorePlan(plan.id) ? null : (
          <>
            <div
              className="my-1 h-px bg-steel-mist/60"
              role="separator"
            />
            <DropdownMenuItem
              icon={TrashIcon}
              onClick={onDelete}
              tone="danger"
            >
              Delete
            </DropdownMenuItem>
          </>
        )}
      </Dropdown>
    </div>
  </DashboardListRow>
);
