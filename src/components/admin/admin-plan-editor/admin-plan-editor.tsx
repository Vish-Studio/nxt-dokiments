"use client";

import { CrownSimpleIcon, FloppyDiskIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminChoiceGroup } from "@/components/admin/admin-choice-group/admin-choice-group";
import { AdminFormSection } from "@/components/admin/admin-form-section/admin-form-section";
import { AdminQueryState } from "@/components/admin/admin-query-state/admin-query-state";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { Button } from "@/components/commons/button/button";
import { Checkbox } from "@/components/commons/checkbox/checkbox";
import { ConfirmDialog } from "@/components/commons/confirm-dialog/confirm-dialog";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { Input } from "@/components/commons/input/input";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { PlanCard } from "@/components/commons/plan-card/plan-card";
import {
  useAdminPlansQuery,
  useSaveAdminPlansMutation,
} from "@/hooks/queries/use-admin-plans";
import { usePageHeader } from "@/hooks/use-page-header";
import {
  describePlanKind,
  planVariantOptions,
  websiteActionLabel,
} from "@/lib/admin/plans/plan-card-options";
import { iconSize } from "@/lib/icons";
import {
  createBlankPlan,
  makePlanId,
  upsertPlan,
} from "@/lib/subscription/plan-catalog";
import { planLimits, PlanSchema } from "@/lib/subscription/plan-schema";
import { isCorePlan, type PlanPricing } from "@/lib/subscription/plans";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/stores/toast-store";

export interface AdminPlanEditorProps {
  /** The plan to edit, or `"new"` for a new contact package. */
  planId: string;
}

const LIST_HREF = "/admin/plans";

type FieldErrors = Partial<Record<keyof PlanPricing, string>>;

/** What to say under a field the schema refused. */
const fieldMessages: FieldErrors = {
  description: "Add one line about who the plan is for.",
  features: `List 1 to ${planLimits.features} features, one per line, each up to ${planLimits.feature} characters.`,
  highlight: `Keep the tag to ${planLimits.highlight} characters.`,
  name: `Add a name of up to ${planLimits.name} characters.`,
  period: `Keep the period to ${planLimits.period} characters.`,
  price: `Add the price as shown, up to ${planLimits.price} characters, like $15.99.`,
  pricePrefix: `Keep the text before the price to ${planLimits.pricePrefix} characters.`,
};

const textareaClassName =
  "textarea min-h-40 w-full border border-steel-mist bg-base-200 text-base text-nox-noir transition-colors placeholder:text-nox-noir/40 focus:border-nox-noir focus:bg-base-100 focus:outline-none focus:ring-2 focus:ring-nox-noir/15";

const splitFeatures = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * The plan card editor, at `/admin/plans/[id]` (`new` for a contact package).
 *
 * Three sections (Card, Price, What's included) beside a live preview of the
 * card exactly as the website and the Subscription page draw it. Saving
 * validates, confirms, then saves the whole list (`PUT /api/admin/plans`). A
 * new plan's ID is made once from its name. Free, Silver and Gold say that
 * their limits live in code, so editing the words never changes what an
 * account can do.
 */
export const AdminPlanEditor = ({ planId }: AdminPlanEditorProps) => {
  const router = useRouter();
  const showToast = useToastStore((state) => state.showToast);
  const plansQuery = useAdminPlansQuery();
  const savePlans = useSaveAdminPlansMutation();
  const isNew = planId === "new";
  const catalog = plansQuery.data;
  const stored = catalog?.plans.find((plan) => plan.id === planId);

  const [draft, setDraft] = useState<PlanPricing | null>(null);
  const [featuresText, setFeaturesText] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  usePageHeader({
    back: { href: LIST_HREF, label: "Plans" },
    title: isNew ? "New plan" : `Edit ${stored?.name ?? "plan"}`,
  });

  // Start from the stored plan (or a blank one) once the list has loaded.
  if (catalog && draft === null && (isNew || stored)) {
    const start = isNew ? createBlankPlan() : { ...stored! };
    setDraft(start);
    setFeaturesText(start.features.join("\n"));
  }

  const update = (changes: Partial<PlanPricing>) => {
    setDraft((current) => (current ? { ...current, ...changes } : current));
    setErrors({});
  };

  const finalise = (): PlanPricing | null => {
    if (!draft || !catalog) return null;

    return {
      ...draft,
      features: splitFeatures(featuresText),
      id:
        draft.id ||
        makePlanId(
          draft.name,
          catalog.plans.map((plan) => plan.id),
        ),
    };
  };

  const requestSave = () => {
    const plan = finalise();
    if (!plan || !catalog) return;

    const parsed = PlanSchema.safeParse(plan);

    if (!parsed.success) {
      const found: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof PlanPricing;
        found[field] = fieldMessages[field] ?? "Check this field.";
      }
      setErrors(found);
      showToast({
        message: "Fix the highlighted fields first.",
        tone: "error",
      });
      return;
    }

    if (isNew && catalog.plans.length >= planLimits.plans) {
      showToast({
        message: `You can have up to ${planLimits.plans} plans. Delete one first.`,
        tone: "error",
      });
      return;
    }

    setIsConfirmOpen(true);
  };

  const save = () => {
    const plan = finalise();
    if (!plan || !catalog) return;

    savePlans.mutate(
      {
        plans: upsertPlan(catalog.plans, PlanSchema.parse(plan)),
        updateTime: catalog.updateTime,
      },
      {
        onError: (error) => {
          setIsConfirmOpen(false);
          showToast({ message: error.message, tone: "error" });
        },
        onSuccess: () => {
          showToast({
            message: isNew ? `${plan.name} added.` : "Changes saved.",
            tone: "success",
          });
          router.push(LIST_HREF);
        },
      },
    );
  };

  return (
    <AdminQueryState
      errorTitle="We couldn't load this plan"
      isError={plansQuery.isError}
      isPending={plansQuery.isPending}
      loadingMessage="Loading plan"
      onRetry={() => void plansQuery.refetch()}
    >
      {!draft ? (
        <EmptyState
          action={
            <LinkButton
              href={LIST_HREF}
              size="sm"
              variant="primary"
            >
              Back to plans
            </LinkButton>
          }
          description="Check the link, or pick the plan from the list."
          icon={
            <CrownSimpleIcon
              aria-hidden
              size={iconSize.feature}
              weight="bold"
            />
          }
          title="Plan not found"
        />
      ) : (
        <div className="admin-plan-editor grid gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm text-nox-noir/70">
            <AdminStatusPill
              label={isNew ? "New plan" : draft.hidden ? "Hidden" : "Shown"}
              tone={isNew ? "neutral" : draft.hidden ? "neutral" : "success"}
            />
            <span>{describePlanKind(draft.id ? draft : { id: "new" })}</span>
            {draft.id ? (
              <span>
                · ID <code className="font-mono text-xs">{draft.id}</code>
              </span>
            ) : null}
          </div>

          {isCorePlan(draft.id) ? (
            <p className="rounded-box bg-play-blue/25 px-4 py-3 text-sm text-nox-noir/80">
              {draft.name} is an account plan: what its accounts can do is set
              in the app, not here. Keep the features below in line with it, and
              hide the card rather than delete it.
            </p>
          ) : (
            <p className="rounded-box bg-play-blue/25 px-4 py-3 text-sm text-nox-noir/80">
              A package is sold by contacting us, so its button reads
              &ldquo;Contact us&rdquo;. It doesn&apos;t change what any account
              can do.
            </p>
          )}

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <form
              className="flex flex-col overflow-hidden rounded-box border border-steel-mist bg-base-100"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                requestSave();
              }}
            >
              <div className="grid gap-8 p-5 sm:p-6">
                <AdminFormSection
                  number={1}
                  title="Card"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      error={errors.name}
                      id="plan-name"
                      label="Name"
                      maxLength={planLimits.name}
                      onChange={(event) => update({ name: event.target.value })}
                      placeholder="Agency"
                      value={draft.name}
                    />
                    <Input
                      error={errors.highlight}
                      id="plan-highlight"
                      label="Tag (optional)"
                      maxLength={planLimits.highlight}
                      onChange={(event) =>
                        update({ highlight: event.target.value })
                      }
                      placeholder="Most Popular"
                      value={draft.highlight ?? ""}
                    />
                  </div>
                  <Input
                    error={errors.description}
                    id="plan-description"
                    label="Line under the price"
                    maxLength={planLimits.description}
                    onChange={(event) =>
                      update({ description: event.target.value })
                    }
                    placeholder="Who the plan is for, in one sentence"
                    value={draft.description}
                  />
                  <AdminChoiceGroup
                    label="Colour"
                    onChange={(variant) => update({ variant })}
                    options={planVariantOptions.map((option) => ({
                      label: option.label,
                      value: option.value,
                    }))}
                    value={draft.variant}
                    variant="chip"
                  />
                  <Checkbox
                    checked={Boolean(draft.hidden)}
                    helperText="Hidden plans stay here but leave the website and the Subscription page."
                    label="Hide from customers"
                    onChange={(event) =>
                      update({ hidden: event.target.checked })
                    }
                  />
                </AdminFormSection>

                <AdminFormSection
                  number={2}
                  title="Price"
                >
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                      error={errors.pricePrefix}
                      id="plan-price-prefix"
                      label="Before the price"
                      maxLength={planLimits.pricePrefix}
                      onChange={(event) =>
                        update({ pricePrefix: event.target.value })
                      }
                      placeholder="Starting from"
                      value={draft.pricePrefix ?? ""}
                    />
                    <Input
                      error={errors.price}
                      id="plan-price"
                      label="Price"
                      maxLength={planLimits.price}
                      onChange={(event) =>
                        update({ price: event.target.value })
                      }
                      placeholder="$15.99"
                      value={draft.price}
                    />
                    <Input
                      error={errors.period}
                      id="plan-period"
                      label="After the price"
                      maxLength={planLimits.period}
                      onChange={(event) =>
                        update({ period: event.target.value })
                      }
                      placeholder="/month incl. VAT"
                      value={draft.period ?? ""}
                    />
                  </div>
                  <p className="text-xs text-nox-noir/60">
                    Type the price as customers should read it. Invoices use
                    their own prices, so change those on the Invoices page too.
                  </p>
                </AdminFormSection>

                <AdminFormSection
                  number={3}
                  title="What's included"
                >
                  <label className="form-control w-full">
                    <span className="label pb-2">
                      <span className="label-text font-title text-sm font-semibold text-nox-noir">
                        Features, one per line
                      </span>
                    </span>
                    <textarea
                      aria-describedby={
                        errors.features ? "plan-features-error" : undefined
                      }
                      aria-invalid={errors.features ? "true" : "false"}
                      className={cn(
                        textareaClassName,
                        errors.features &&
                          "border-error focus:border-error focus:ring-error/20",
                      )}
                      id="plan-features"
                      onChange={(event) => {
                        setFeaturesText(event.target.value);
                        setErrors({});
                      }}
                      placeholder={"Unlimited documents\nPriority support"}
                      value={featuresText}
                    />
                    {errors.features ? (
                      <span className="label pt-2">
                        <span
                          className="label-text-alt text-error"
                          id="plan-features-error"
                        >
                          {errors.features}
                        </span>
                      </span>
                    ) : null}
                  </label>
                </AdminFormSection>
              </div>

              <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-steel-mist/70 bg-base-100 px-5 py-4 sm:px-6">
                <LinkButton
                  href={LIST_HREF}
                  size="sm"
                  variant="outline"
                >
                  Cancel
                </LinkButton>
                <span className="flex-1" />
                <Button
                  icon={
                    <FloppyDiskIcon
                      aria-hidden
                      size={iconSize.control}
                      weight="bold"
                    />
                  }
                  iconPosition="left"
                  size="sm"
                  type="submit"
                  variant="accent"
                >
                  {isNew ? "Add plan" : "Save changes"}
                </Button>
              </div>
            </form>

            <section
              aria-label="Preview"
              className="grid gap-3 xl:sticky xl:top-28"
            >
              <div>
                <p className="font-title text-xs font-bold uppercase text-nox-noir/60">
                  Preview
                </p>
                <h2 className="font-title text-xl font-bold text-nox-noir">
                  On the website and Subscription page
                </h2>
              </div>
              <div
                className="rounded-box bg-base-200 p-4 sm:p-6"
                inert
              >
                <PlanCard
                  action={{ label: websiteActionLabel(draft) }}
                  className="mx-auto max-w-sm"
                  description={draft.description || "Who the plan is for"}
                  features={
                    splitFeatures(featuresText).length
                      ? splitFeatures(featuresText)
                      : ["Your first feature"]
                  }
                  highlight={draft.highlight || undefined}
                  name={draft.name || "Plan name"}
                  period={draft.period || undefined}
                  price={draft.price || "$0"}
                  pricePrefix={draft.pricePrefix || undefined}
                  variant={draft.variant}
                />
              </div>
            </section>
          </div>

          <ConfirmDialog
            confirmLabel={isNew ? "Add plan" : "Save changes"}
            confirmLoading={savePlans.isPending}
            confirmVariant="accent"
            description={
              draft.hidden
                ? "It's hidden, so customers won't see it until you show it."
                : "Customers see it on the website and the Subscription page on their next visit."
            }
            icon={CrownSimpleIcon}
            onClose={() => setIsConfirmOpen(false)}
            onConfirm={save}
            open={isConfirmOpen}
            title={isNew ? "Add this plan?" : "Save changes to this plan?"}
            tone="info"
          />
        </div>
      )}
    </AdminQueryState>
  );
};
