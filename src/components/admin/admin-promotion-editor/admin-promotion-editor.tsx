"use client";

import { PaperPlaneTiltIcon, TicketIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminFormSection } from "@/components/admin/admin-form-section/admin-form-section";
import { AdminSampleNotice } from "@/components/admin/admin-sample-notice/admin-sample-notice";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { Button } from "@/components/commons/button/button";
import { ConfirmDialog } from "@/components/commons/confirm-dialog/confirm-dialog";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { Input } from "@/components/commons/input/input";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { PromoCodeCallout } from "@/components/commons/promo-code-callout/promo-code-callout";
import { usePageHeader } from "@/hooks/use-page-header";
import { formatDate } from "@/lib/admin/format";
import {
  createPromoCampaign,
  getCampaignStatus,
  makeCampaignId,
  type PromoCampaign,
  type PromoCampaignErrors,
  promoCampaignLimits,
  validatePromoCampaign,
} from "@/lib/admin/promotions/promo-campaign";
import {
  formatDayKey,
  scheduleStatusLabels,
  scheduleStatusTones,
  toDayKey,
} from "@/lib/admin/schedule";
import { iconSize } from "@/lib/icons";
import { useAdminPromotionsStore } from "@/stores/admin-promotions-store";
import { useToastStore } from "@/stores/toast-store";

export interface AdminPromotionEditorProps {
  /** The campaign to edit, or `"new"` for a blank draft. */
  campaignId: string;
}

const LIST_HREF = "/admin/promotions";

/**
 * The promo campaign editor, at `/admin/promotions/[id]` (`new` for a blank
 * draft).
 *
 * Three sections (Campaign, Offer and limit, Timing) beside a live preview of
 * the sign-up callout customers see. Publishing validates (a code may belong to
 * one campaign only), then confirms. A live campaign offers "Stop campaign"
 * and "Save changes" instead of "Save draft" and "Publish". The ID is made
 * once from the first name and never changes, because redemptions are stored
 * under it.
 */
export const AdminPromotionEditor = ({
  campaignId,
}: AdminPromotionEditorProps) => {
  const router = useRouter();
  const showToast = useToastStore((state) => state.showToast);
  const campaigns = useAdminPromotionsStore((state) => state.campaigns);
  const saveCampaign = useAdminPromotionsStore((state) => state.saveCampaign);
  const isNew = campaignId === "new";
  const stored = campaigns.find((campaign) => campaign.id === campaignId);

  const [today] = useState(toDayKey);
  const [draft, setDraft] = useState<PromoCampaign | undefined>(() =>
    isNew ? createPromoCampaign("") : stored && { ...stored },
  );
  const [maxInput, setMaxInput] = useState(() =>
    stored?.maxRedemptions ? String(stored.maxRedemptions) : "",
  );
  const [errors, setErrors] = useState<PromoCampaignErrors>({});
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  usePageHeader({
    back: { href: LIST_HREF, label: "Promotions" },
    title: isNew ? "New campaign" : "Edit campaign",
  });

  if (!draft) {
    return (
      <EmptyState
        action={
          <LinkButton
            href={LIST_HREF}
            size="sm"
            variant="primary"
          >
            Back to promotions
          </LinkButton>
        }
        description="Check the link, or pick the campaign from the list."
        icon={
          <TicketIcon
            aria-hidden
            size={iconSize.feature}
            weight="bold"
          />
        }
        title="Campaign not found"
      />
    );
  }

  const savedStatus = stored ? getCampaignStatus(stored, today) : "draft";
  const isPublished = stored?.state === "published";
  const nextStatus = getCampaignStatus({ ...draft, state: "published" }, today);

  const update = (changes: Partial<PromoCampaign>) => {
    setDraft({ ...draft, ...changes });
    setErrors({});
  };

  /** The draft with its ID fixed and its cap parsed, ready to save. */
  const finalise = (state: PromoCampaign["state"]): PromoCampaign => ({
    ...draft,
    code: draft.code.trim(),
    id:
      draft.id ||
      makeCampaignId(draft.label, Date.now().toString(36).slice(-4)),
    maxRedemptions: maxInput.trim() === "" ? null : Number(maxInput),
    state,
  });

  const leave = (message: string) => {
    showToast({ message, tone: "success" });
    router.push(LIST_HREF);
  };

  const requestPublish = () => {
    const found = validatePromoCampaign(finalise("published"), campaigns);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      showToast({
        message: "Fix the highlighted fields first.",
        tone: "error",
      });
      return;
    }

    setIsConfirmOpen(true);
  };

  const publish = () => {
    saveCampaign(finalise("published"));
    setIsConfirmOpen(false);
    leave(
      nextStatus === "scheduled"
        ? `Campaign scheduled for ${formatDayKey(draft.startsOn)}.`
        : isPublished
          ? "Changes saved."
          : "Campaign published.",
    );
  };

  const saveAsDraft = () => {
    if (!draft.label.trim()) {
      setErrors({ label: "Add a name so you can find it later." });
      return;
    }

    saveCampaign(finalise("draft"));
    leave(isPublished ? "Campaign stopped." : "Draft saved.");
  };

  return (
    <div className="admin-promotion-editor grid gap-4">
      <AdminSampleNotice reason="Sign-up still checks codes in promo-codes.ts, so saved campaigns last for this session only and can't be redeemed yet." />

      <div className="flex flex-wrap items-center gap-2 text-sm text-nox-noir/70">
        <AdminStatusPill
          label={isNew ? "New draft" : scheduleStatusLabels[savedStatus]}
          tone={isNew ? "neutral" : scheduleStatusTones[savedStatus]}
        />
        {stored ? (
          <span>
            Last edited {formatDate(stored.updatedAt)} · ID{" "}
            <code className="font-mono text-xs">{stored.id}</code>
          </span>
        ) : (
          <span>Not saved yet</span>
        )}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <form
          className="flex flex-col overflow-hidden rounded-box border border-steel-mist bg-base-100"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            requestPublish();
          }}
        >
          <div className="grid gap-8 p-5 sm:p-6">
            <AdminFormSection
              number={1}
              title="Campaign"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  error={errors.label}
                  id="promo-label"
                  label="Name"
                  maxLength={promoCampaignLimits.label}
                  onChange={(event) => update({ label: event.target.value })}
                  placeholder="Year-end invoicing"
                  value={draft.label}
                />
                <Input
                  autoCapitalize="characters"
                  className="font-mono"
                  error={errors.code}
                  id="promo-code"
                  label="Code"
                  maxLength={promoCampaignLimits.codeMax}
                  onChange={(event) => update({ code: event.target.value })}
                  placeholder="YEAREND26"
                  spellCheck={false}
                  value={draft.code}
                />
              </div>
              <Input
                error={errors.description}
                id="promo-description"
                label="Line under the name"
                maxLength={promoCampaignLimits.description}
                onChange={(event) =>
                  update({ description: event.target.value })
                }
                placeholder="What the code unlocks, in one sentence"
                value={draft.description}
              />
              {isPublished ? (
                <p className="text-xs text-nox-noir/60">
                  Changing the code of a live campaign stops the old code
                  working at once.
                </p>
              ) : null}
            </AdminFormSection>

            <AdminFormSection
              number={2}
              title="Offer and limit"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  error={errors.offer}
                  id="promo-offer"
                  label="Offer"
                  maxLength={promoCampaignLimits.offer}
                  onChange={(event) => update({ offer: event.target.value })}
                  placeholder="Silver free for 1 month"
                  value={draft.offer}
                />
                <Input
                  error={errors.maxRedemptions}
                  id="promo-max"
                  inputMode="numeric"
                  label="Redemption limit"
                  min={1}
                  onChange={(event) => {
                    setMaxInput(event.target.value);
                    setErrors({});
                  }}
                  placeholder="No limit"
                  type="number"
                  value={maxInput}
                />
              </div>
              <p className="text-xs text-nox-noir/60">
                Each account can redeem a code once, whatever the limit.
              </p>
            </AdminFormSection>

            <AdminFormSection
              number={3}
              title="Timing"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="promo-starts"
                  label="Starts"
                  onChange={(event) => update({ startsOn: event.target.value })}
                  type="date"
                  value={draft.startsOn}
                />
                <Input
                  error={errors.endsOn}
                  id="promo-ends"
                  label="Ends"
                  min={draft.startsOn || undefined}
                  onChange={(event) => update({ endsOn: event.target.value })}
                  type="date"
                  value={draft.endsOn}
                />
              </div>
              <p className="text-xs text-nox-noir/60">
                Leave the dates empty to start as soon as it&apos;s published
                and run until you stop it.
              </p>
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
              icon={null}
              onClick={saveAsDraft}
              size="sm"
              type="button"
              variant="secondary"
            >
              {isPublished ? "Stop campaign" : "Save draft"}
            </Button>
            <Button
              icon={
                <PaperPlaneTiltIcon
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
              {isPublished ? "Save changes" : "Publish"}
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
              On the sign-up page
            </h2>
          </div>
          <div className="rounded-box bg-base-200 p-4 sm:p-5">
            <PromoCodeCallout
              promo={{
                code: draft.code.trim() || "YOURCODE",
                label: draft.label.trim() || "Campaign name",
              }}
            />
          </div>
          <dl className="grid gap-2 text-sm">
            {[
              ["Offer", draft.offer.trim() || "—"],
              ["Limit", maxInput.trim() ? `${maxInput} accounts` : "No limit"],
              [
                "Runs",
                draft.startsOn || draft.endsOn
                  ? `${draft.startsOn ? formatDayKey(draft.startsOn) : "When published"} to ${draft.endsOn ? formatDayKey(draft.endsOn) : "no end"}`
                  : "From publishing, no end",
              ],
            ].map(([term, value]) => (
              <div
                className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5"
                key={term}
              >
                <dt className="text-nox-noir/70">{term}</dt>
                <dd className="text-right font-title font-bold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <ConfirmDialog
        confirmLabel={
          isPublished
            ? "Save changes"
            : nextStatus === "scheduled"
              ? "Schedule campaign"
              : "Publish campaign"
        }
        confirmVariant="accent"
        description={
          nextStatus === "scheduled"
            ? `The code starts working on ${formatDayKey(draft.startsOn)}. You can stop it at any time.`
            : isPublished
              ? "The changes apply to the next person who enters the code."
              : "The code works on sign-up and in Settings straight away. You can stop it at any time."
        }
        icon={TicketIcon}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={publish}
        open={isConfirmOpen}
        title={
          isPublished
            ? "Save changes to this live campaign?"
            : nextStatus === "scheduled"
              ? "Schedule this campaign?"
              : "Publish this campaign?"
        }
        tone="brand"
      />
    </div>
  );
};

export default AdminPromotionEditor;
