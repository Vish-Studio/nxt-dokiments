"use client";

import {
  ChartBarIcon,
  FunnelIcon,
  HeartbeatIcon,
  LockIcon,
  RowsIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";

import { AdminBarList } from "@/components/admin/admin-bar-list/admin-bar-list";
import { AdminColumnChart } from "@/components/admin/admin-column-chart/admin-column-chart";
import { AdminPrivacyNotice } from "@/components/admin/admin-privacy-notice/admin-privacy-notice";
import { AdminSampleNotice } from "@/components/admin/admin-sample-notice/admin-sample-notice";
import { AdminShareLookupForm } from "@/components/admin/admin-share-lookup-form/admin-share-lookup-form";
import { AdminStatTile } from "@/components/admin/admin-stat-tile/admin-stat-tile";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { SettingsCard } from "@/components/dashboard/settings-card/settings-card";
import {
  formatChange,
  formatCount,
  formatDayMonth,
  formatShare,
  pluralise,
} from "@/lib/admin/format";
import { getSampleSharingOverview } from "@/lib/admin/sharing/dummy-data";
import {
  formatReportedCount,
  isSuppressedCount,
} from "@/lib/admin/sharing/share-privacy";
import { useAdminShareLookupStore } from "@/stores/admin-share-lookup-store";

const typeColumns = [
  { className: "col-span-3", label: "Type" },
  { className: "col-span-2 text-right", label: "Shares" },
  { className: "col-span-3 text-right", label: "Signature requests" },
  { className: "col-span-2 text-right", label: "Signed" },
  { className: "col-span-2 text-right", label: "Median to sign" },
];

const formatDays = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

/**
 * The admin Sharing page: how sharing is used and where links get stuck, in
 * totals only.
 *
 * Shared documents and their recipients belong to the account owner, and
 * Dokiments holds them on the owner's behalf (DPA 2017 s.31(4)), so this page
 * never lists a document, an owner or a recipient. Counts under 5 read "Fewer
 * than 5". The one way into a single share is the support lookup, which needs
 * the ID the owner gave and a reason, both recorded. Sample data
 * (`src/lib/admin/sharing/dummy-data.ts`).
 */
export const AdminSharingView = () => {
  const router = useRouter();
  const recordLookup = useAdminShareLookupStore((state) => state.recordLookup);
  const overview = getSampleSharingOverview();
  const { funnel, health, totals } = overview;
  const busiest = overview.daily.reduce(
    (top, day) => (day.count > top.count ? day : top),
    overview.daily[0],
  );

  return (
    <div className="admin-sharing-view grid gap-4">
      <AdminSampleNotice reason="Sharing totals aren't counted across accounts yet, so these numbers are made up." />
      <AdminPrivacyNotice title="Overview only.">
        Dokiments holds shared documents and recipient details for the account
        owner, so this page counts them and never lists them. Figures under 5
        show as &ldquo;Fewer than 5&rdquo;.
      </AdminPrivacyNotice>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatTile
          label="Shared, 30 days"
          note={`${formatChange(totals.sharedChange)} on the previous 30 days`}
          toneClassName="bg-play-teal"
          trend={totals.sharedChange < 0 ? "down" : "up"}
          value={formatCount(totals.shared)}
        />
        <AdminStatTile
          label="Awaiting signature"
          note="Open right now"
          toneClassName="bg-golden-harvest"
          value={formatCount(totals.awaiting)}
        />
        <AdminStatTile
          label="Signed, 30 days"
          note={`${formatShare(funnel.signed, funnel.sent)} of signature requests`}
          toneClassName="bg-success/40"
          value={formatCount(totals.signed)}
        />
        <AdminStatTile
          label="Expired or declined"
          note={`${formatShare(totals.expiredOrDeclined, funnel.sent)} of signature requests`}
          toneClassName="bg-steel-mist"
          value={formatCount(totals.expiredOrDeclined)}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <SettingsCard
          className="xl:col-span-3"
          description={`Last 30 days. Busiest: ${formatDayMonth(busiest.day)}, ${pluralise(busiest.count, "share")}.`}
          icon={ChartBarIcon}
          title="Shares per day"
          tone="teal"
        >
          <AdminColumnChart
            items={overview.daily.map((day) => ({
              label: formatDayMonth(day.day),
              title: `${formatDayMonth(day.day)}: ${pluralise(day.count, "share")}`,
              value: day.count,
            }))}
            label="Shares per day"
            labelEvery={7}
          />
        </SettingsCard>

        <SettingsCard
          className="xl:col-span-2"
          description="Signature requests, last 30 days."
          icon={FunnelIcon}
          title="From sent to signed"
          tone="golden"
        >
          <div className="grid gap-4">
            <AdminBarList
              items={[
                { label: "Sent", note: "100%", value: funnel.sent },
                {
                  label: "Opened by a signer",
                  note: formatShare(funnel.opened, funnel.sent),
                  value: funnel.opened,
                },
                {
                  label: "Signed by everyone",
                  note: formatShare(funnel.signed, funnel.sent),
                  value: funnel.signed,
                },
              ]}
              label="Signature requests from sent to signed"
            />
            <div className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5 text-sm">
              <span className="text-nox-noir/70">Median time to sign</span>
              <b className="font-title">
                {formatDays(overview.medianDaysToSign)}
              </b>
            </div>
          </div>
        </SettingsCard>
      </div>

      <div className="grid gap-4">
        <SettingsCard
          description="Last 30 days. Counts only."
          icon={RowsIcon}
          title="By document type"
          tone="purple"
        >
          <DashboardList columns={typeColumns}>
            {overview.types.map((row) => {
              const hidden = isSuppressedCount(row.shares);

              return (
                <DashboardListRow key={row.type}>
                  <span className="font-title text-sm font-bold sm:col-span-3">
                    {row.type}
                  </span>
                  <span className="whitespace-nowrap text-sm sm:col-span-2 sm:text-right">
                    <span className="sm:hidden">Shares: </span>
                    {formatReportedCount(row.shares)}
                  </span>
                  <span className="text-sm sm:col-span-3 sm:text-right">
                    <span className="sm:hidden">Signature requests: </span>
                    {hidden ? "—" : formatReportedCount(row.requests)}
                  </span>
                  <span className="text-sm sm:col-span-2 sm:text-right">
                    <span className="sm:hidden">Signed: </span>
                    {hidden || row.requests === 0
                      ? "—"
                      : formatShare(row.signed, row.requests)}
                  </span>
                  <span className="text-sm text-nox-noir/70 sm:col-span-2 sm:text-right">
                    <span className="sm:hidden">Median to sign: </span>
                    {hidden || row.medianDaysToSign === null
                      ? "—"
                      : formatDays(row.medianDaysToSign)}
                  </span>
                </DashboardListRow>
              );
            })}
          </DashboardList>
        </SettingsCard>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <SettingsCard
            icon={HeartbeatIcon}
            title="Link health"
            tone="blue"
          >
            <dl className="grid gap-2 text-sm">
              {[
                ["Expired unsigned", formatCount(health.expiredUnsigned)],
                ["Declined by a signer", formatCount(health.declined)],
                ["Invite emails bounced", formatCount(health.bounced)],
                ["Automatic reminders sent", formatCount(health.remindersSent)],
                ["Links revoked by owners", formatCount(health.revokedByOwner)],
              ].map(([term, value]) => (
                <div
                  className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5"
                  key={term}
                >
                  <dt className="text-nox-noir/70">{term}</dt>
                  <dd className="font-title font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </SettingsCard>

          <SettingsCard
            description="Only when an account owner asks for help. You'll see the share's status and dates, never its contents or anyone's email. Each lookup is recorded."
            icon={LockIcon}
            title="Help with one share"
            tone="pink"
          >
            <AdminShareLookupForm
              onSubmit={({ reason, shareId }) => {
                recordLookup(shareId, reason);
                router.push(`/admin/sharing/${encodeURIComponent(shareId)}`);
              }}
            />
          </SettingsCard>
        </div>
      </div>
    </div>
  );
};

export default AdminSharingView;
