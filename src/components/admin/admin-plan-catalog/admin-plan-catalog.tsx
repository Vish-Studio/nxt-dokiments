"use client";

import { CrownSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AdminPlanRow } from "@/components/admin/admin-plan-row/admin-plan-row";
import { AdminQueryState } from "@/components/admin/admin-query-state/admin-query-state";
import { ConfirmDialog } from "@/components/commons/confirm-dialog/confirm-dialog";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { PlanCardList } from "@/components/commons/plan-card-list/plan-card-list";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import {
  useAdminPlansQuery,
  useSaveAdminPlansMutation,
} from "@/hooks/queries/use-admin-plans";
import { websiteActionLabel } from "@/lib/admin/plans/plan-card-options";
import { iconSize } from "@/lib/icons";
import {
  movePlan,
  removePlan,
  togglePlanHidden,
  visiblePlans,
} from "@/lib/subscription/plan-catalog";
import type { PlanPricing } from "@/lib/subscription/plans";
import { useToastStore } from "@/stores/toast-store";

const columns = [
  { className: "col-span-1", label: "Order" },
  { className: "col-span-4", label: "Plan" },
  { className: "col-span-2", label: "Price" },
  { className: "col-span-2", label: "Customers" },
  { className: "col-span-3 text-right", label: "Actions" },
];

/**
 * The plan cards on the admin Plans page: every plan in the order customers
 * see them, with arrows to reorder, Edit, hide or show, and Delete for contact
 * packages, then the cards as the website shows them. Each change saves the
 * whole list at once (`PUT /api/admin/plans`) and reaches the website and the
 * Subscription page on their next visit.
 */
export const AdminPlanCatalog = () => {
  const plansQuery = useAdminPlansQuery();
  const savePlans = useSaveAdminPlansMutation();
  const showToast = useToastStore((state) => state.showToast);
  const [deleting, setDeleting] = useState<PlanPricing | null>(null);
  const catalog = plansQuery.data;

  const save = (plans: PlanPricing[], message: string) => {
    if (!catalog) return;

    savePlans.mutate(
      { plans, updateTime: catalog.updateTime },
      {
        onError: (error) =>
          showToast({ message: error.message, tone: "error" }),
        onSuccess: () => showToast({ message, tone: "success" }),
      },
    );
  };

  return (
    <section
      aria-labelledby="admin-plan-catalog-title"
      className="admin-plan-catalog grid gap-4 rounded-box border border-steel-mist bg-base-100 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            className="font-title text-xl font-bold text-nox-noir"
            id="admin-plan-catalog-title"
          >
            Plan cards
          </h2>
          <p className="mt-1 text-sm text-nox-noir/60">
            What the website and the Subscription page show, in this order.
          </p>
        </div>
        <LinkButton
          href="/admin/plans/new"
          icon={
            <PlusIcon
              aria-hidden
              size={iconSize.control}
              weight="bold"
            />
          }
          iconPosition="left"
          size="sm"
          variant="accent"
        >
          Add plan
        </LinkButton>
      </div>

      <AdminQueryState
        errorTitle="We couldn't load the plan cards"
        isError={plansQuery.isError}
        isPending={plansQuery.isPending}
        loadingMessage="Loading plan cards"
        onRetry={() => void plansQuery.refetch()}
      >
        {catalog ? (
          <>
            {catalog.isDefault ? (
              <p className="rounded-box bg-play-blue/25 px-4 py-3 text-sm text-nox-noir/80">
                These are the plans built into the site. Your first change saves
                them, and from then on the site shows what you save here.
              </p>
            ) : null}

            <DashboardList
              columns={columns}
              ordered
            >
              {catalog.plans.map((plan, index) => (
                <AdminPlanRow
                  disabled={savePlans.isPending}
                  isFirst={index === 0}
                  isLast={index === catalog.plans.length - 1}
                  key={plan.id}
                  onDelete={() => setDeleting(plan)}
                  onMove={(direction) =>
                    save(
                      movePlan(catalog.plans, plan.id, direction),
                      `${plan.name} moved.`,
                    )
                  }
                  onToggleHidden={() =>
                    save(
                      togglePlanHidden(catalog.plans, plan.id),
                      plan.hidden
                        ? `${plan.name} is shown to customers.`
                        : `${plan.name} is hidden from customers.`,
                    )
                  }
                  plan={plan}
                  position={index + 1}
                />
              ))}
            </DashboardList>

            <div className="grid gap-3 border-t border-steel-mist/70 pt-4">
              <h3 className="font-title text-sm font-bold uppercase text-nox-noir/60">
                As customers see them
              </h3>
              {visiblePlans(catalog.plans).length ? (
                <div
                  className="rounded-box bg-base-200 p-4"
                  inert
                >
                  <PlanCardList
                    actionFor={(plan) => ({ label: websiteActionLabel(plan) })}
                    plans={visiblePlans(catalog.plans)}
                  />
                </div>
              ) : (
                <p className="text-sm text-nox-noir/60">
                  Every plan is hidden, so the pricing section is empty.
                </p>
              )}
            </div>
          </>
        ) : null}
      </AdminQueryState>

      <ConfirmDialog
        confirmLabel="Delete plan"
        confirmVariant="danger"
        description={
          deleting?.hidden
            ? "It's hidden already, so customers won't notice. This can't be undone."
            : "It leaves the website and the Subscription page straight away. This can't be undone."
        }
        icon={CrownSimpleIcon}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting && catalog) {
            save(
              removePlan(catalog.plans, deleting.id),
              `${deleting.name} deleted.`,
            );
          }
          setDeleting(null);
        }}
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? "plan"}?`}
        tone="danger"
      />
    </section>
  );
};
