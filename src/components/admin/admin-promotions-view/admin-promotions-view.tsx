"use client";

import { PencilSimpleIcon, PlusIcon, TicketIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AdminSampleNotice } from "@/components/admin/admin-sample-notice/admin-sample-notice";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { SettingsCard } from "@/components/dashboard/settings-card/settings-card";
import { formatCount, formatDateTime, pluralise } from "@/lib/admin/format";
import { getSamplePromoUsage } from "@/lib/admin/promotions/dummy-data";
import {
  getCampaignStatus,
  type PromoCampaign,
} from "@/lib/admin/promotions/promo-campaign";
import {
  formatDayKey,
  scheduleStatusLabels,
  scheduleStatusTones,
  toDayKey,
} from "@/lib/admin/schedule";
import { iconSize } from "@/lib/icons";
import { useAdminPromotionsStore } from "@/stores/admin-promotions-store";

const redemptionColumns = [
  { className: "col-span-5", label: "Account" },
  { className: "col-span-4", label: "Campaign" },
  { className: "col-span-3 text-right", label: "Redeemed" },
];

/** "15/12/26 to 31/12/26", "From 15/12/26", "Until 31/12/26" or "No end date". */
const formatRuns = (campaign: PromoCampaign) => {
  if (campaign.startsOn && campaign.endsOn)
    return `${formatDayKey(campaign.startsOn)} to ${formatDayKey(campaign.endsOn)}`;
  if (campaign.startsOn) return `From ${formatDayKey(campaign.startsOn)}`;
  if (campaign.endsOn) return `Until ${formatDayKey(campaign.endsOn)}`;
  return "No end date";
};

/**
 * The admin Promotions page: every campaign with its status, a way to create
 * and edit them, and recent redemptions.
 *
 * Campaigns come from `useAdminPromotionsStore`, which starts from the real
 * registry (`src/lib/promo/promo-codes.ts`) plus sample campaigns. Edits last
 * for the session: sign-up keeps checking the registry until campaigns are
 * stored in Firestore. Redemption counts are sample data until a per-campaign
 * counter exists.
 */
export const AdminPromotionsView = () => {
  const [today] = useState(toDayKey);
  const campaigns = useAdminPromotionsStore((state) => state.campaigns).map(
    (campaign) => ({
      campaign,
      status: getCampaignStatus(campaign, today),
      usage: getSamplePromoUsage(campaign.id),
    }),
  );
  const recent = campaigns
    .flatMap(({ campaign, usage }) =>
      usage.recent.map((redemption) => ({
        ...redemption,
        campaign: campaign.label,
      })),
    )
    .sort((a, b) => b.at - a.at);

  return (
    <div className="admin-promotions-view grid gap-4">
      <AdminSampleNotice reason="Sign-up still checks codes in promo-codes.ts, so new and edited campaigns last for this session only." />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-nox-noir/70">
          {pluralise(campaigns.length, "campaign")}
        </p>
        <LinkButton
          href="/admin/promotions/new"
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
          New campaign
        </LinkButton>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {campaigns.map(({ campaign, status, usage }) => (
          <SettingsCard
            action={
              <AdminStatusPill
                label={scheduleStatusLabels[status]}
                tone={scheduleStatusTones[status]}
              />
            }
            description={campaign.description || "No description yet."}
            icon={TicketIcon}
            key={campaign.id}
            title={campaign.label}
            tone="golden"
          >
            <div className="grid gap-3">
              <dl className="grid gap-2 text-sm">
                <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5">
                  <dt className="text-nox-noir/70">Code</dt>
                  <dd>
                    <code className="rounded-md border border-dashed border-nox-noir px-2 py-0.5 font-mono text-xs font-bold">
                      {campaign.code || "—"}
                    </code>
                  </dd>
                </div>
                {[
                  ["Offer", campaign.offer || "—"],
                  ["Runs", formatRuns(campaign)],
                  [
                    "Redeemed (sample)",
                    campaign.maxRedemptions
                      ? `${formatCount(usage.redeemed)} of ${formatCount(campaign.maxRedemptions)}`
                      : formatCount(usage.redeemed),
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
              <LinkButton
                aria-label={`Edit ${campaign.label}`}
                className="justify-self-start"
                href={`/admin/promotions/${campaign.id}`}
                icon={
                  <PencilSimpleIcon
                    aria-hidden
                    size={iconSize.control}
                    weight="bold"
                  />
                }
                iconPosition="left"
                size="sm"
                variant="outline"
              >
                Edit
              </LinkButton>
            </div>
          </SettingsCard>
        ))}
      </div>

      <SettingsCard
        icon={TicketIcon}
        title="Recent redemptions"
        tone="teal"
      >
        <div className="grid gap-3">
          <AdminSampleNotice reason="Redemptions are stored under each account and can't be counted across accounts yet." />
          <DashboardList columns={redemptionColumns}>
            {recent.map((redemption) => (
              <DashboardListRow key={`${redemption.email}-${redemption.at}`}>
                <span className="min-w-0 sm:col-span-5">
                  <span className="block truncate font-title text-sm font-bold">
                    {redemption.name}
                  </span>
                  <span className="block truncate text-xs text-nox-noir/60">
                    {redemption.email}
                  </span>
                </span>
                <span className="text-sm sm:col-span-4">
                  {redemption.campaign}
                </span>
                <time
                  className="text-sm text-nox-noir/70 sm:col-span-3 sm:text-right"
                  dateTime={new Date(redemption.at).toISOString()}
                >
                  {formatDateTime(redemption.at)}
                </time>
              </DashboardListRow>
            ))}
          </DashboardList>
        </div>
      </SettingsCard>
    </div>
  );
};

export default AdminPromotionsView;
