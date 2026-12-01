"use client";

import {
  ClockCounterClockwiseIcon,
  EyeIcon,
  LinkIcon,
  LockIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import Link from "next/link";

import { AdminPrivacyNotice } from "@/components/admin/admin-privacy-notice/admin-privacy-notice";
import { AdminSampleNotice } from "@/components/admin/admin-sample-notice/admin-sample-notice";
import { AdminShareLookupForm } from "@/components/admin/admin-share-lookup-form/admin-share-lookup-form";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { SettingsCard } from "@/components/dashboard/settings-card/settings-card";
import { usePageHeader } from "@/hooks/use-page-header";
import { formatDate, formatDateTime, pluralise } from "@/lib/admin/format";
import type { ShareLookup } from "@/lib/admin/sharing/dummy-data";
import {
  shareStatusLabels,
  shareStatusTones,
} from "@/lib/admin/sharing/share-status";
import { iconSize } from "@/lib/icons";
import { useAdminShareLookupStore } from "@/stores/admin-share-lookup-store";

export interface AdminSharingDetailViewProps {
  /** The share's support view. The page resolves it and 404s when it does not exist. */
  lookup: ShareLookup;
}

const recipientColumns = [
  { className: "col-span-3", label: "Recipient" },
  { className: "col-span-2", label: "Role" },
  { className: "col-span-2", label: "Invite email" },
  { className: "col-span-2", label: "Opened" },
  { className: "col-span-3 text-right", label: "Status" },
];

/**
 * The support lookup for one share, at `/admin/sharing/[id]`.
 *
 * Shows the share's state and dates only after the admin records which
 * support request it answers, so reaching it by URL still needs a reason.
 * Recipients are numbered, never named, and the document's title, contents,
 * field values and signatures are not shown at all: they belong to the owner,
 * whom Dokiments serves as a processor (DPA 2017 s.31(4)). Read-only; resend,
 * extend and revoke stay with the owner in the app. Sample data.
 */
export const AdminSharingDetailView = ({
  lookup,
}: AdminSharingDetailViewProps) => {
  const record = useAdminShareLookupStore((state) =>
    state.lookups.find((item) => item.shareId === lookup.id),
  );
  const recordLookup = useAdminShareLookupStore((state) => state.recordLookup);

  usePageHeader({
    back: { href: "/admin/sharing", label: "Sharing" },
    title: `Share ${lookup.id}`,
  });

  if (!record) {
    return (
      <div className="admin-sharing-detail-view grid max-w-2xl gap-4">
        <SettingsCard
          description="Say which support request this lookup answers. It's recorded with your name before the share's status is shown."
          icon={LockIcon}
          title="Why are you looking?"
          tone="pink"
        >
          <AdminShareLookupForm
            fixedShareId={lookup.id}
            onSubmit={({ reason }) => recordLookup(lookup.id, reason)}
            submitLabel="Show status"
          />
        </SettingsCard>
      </div>
    );
  }

  return (
    <div className="admin-sharing-detail-view grid gap-4">
      <AdminSampleNotice reason="Shares can't be looked up across accounts yet, so this one is made up." />
      <AdminPrivacyNotice title="Support lookup, recorded.">
        Looked up on {formatDateTime(record.at)} for &ldquo;{record.reason}
        &rdquo;. Recipients are numbered, not named.
      </AdminPrivacyNotice>

      <section className="flex flex-wrap items-center gap-4 rounded-box bg-base-200 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-title text-2xl font-bold text-nox-noir">
              {lookup.kind} · {lookup.type}
            </h2>
            <AdminStatusPill
              label={shareStatusLabels[lookup.status]}
              tone={shareStatusTones[lookup.status]}
            />
          </div>
          <p className="mt-1 text-sm text-nox-noir/70">
            Sent {formatDateTime(lookup.sentAt)} from{" "}
            <Link
              className="font-title font-bold text-nox-noir underline underline-offset-2"
              href={`/admin/users/${lookup.ownerUid}`}
            >
              the owner&rsquo;s account
            </Link>{" "}
            · {pluralise(lookup.recipients.length, "recipient")}
          </p>
        </div>
        <p className="text-xs text-nox-noir/70 sm:max-w-56 sm:text-right">
          Resend, extend and revoke stay with the owner in the app.
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-box bg-base-200 p-6 text-center">
          <span className="flex size-14 items-center justify-center rounded-box bg-nox-noir text-white">
            <LockIcon
              aria-hidden
              size={iconSize.tile}
              weight="bold"
            />
          </span>
          <h3 className="font-title text-lg font-bold text-nox-noir">
            Contents stay private
          </h3>
          <p className="max-w-xs text-sm leading-6 text-nox-noir/70">
            The document, its title, field values and signatures open only for
            the owner and their recipients.
          </p>
        </section>

        <SettingsCard
          className="lg:col-span-2"
          description={pluralise(lookup.recipients.length, "recipient")}
          icon={UsersIcon}
          title="Recipients"
          tone="teal"
        >
          <DashboardList columns={recipientColumns}>
            {lookup.recipients.map((recipient) => (
              <DashboardListRow key={recipient.position}>
                <span className="font-title text-sm font-bold sm:col-span-3">
                  Recipient {recipient.position}
                </span>
                <span className="text-sm sm:col-span-2">{recipient.role}</span>
                <span className="text-sm sm:col-span-2">
                  <span className="sm:hidden">Invite email: </span>
                  {recipient.delivery === "bounced" ? (
                    <b className="font-title text-error">Bounced</b>
                  ) : (
                    "Delivered"
                  )}
                </span>
                <span className="text-sm text-nox-noir/70 sm:col-span-2">
                  <span className="sm:hidden">Opened: </span>
                  {recipient.opened ? "Yes" : "Not yet"}
                </span>
                <span className="sm:col-span-3 sm:text-right">
                  <AdminStatusPill
                    label={shareStatusLabels[recipient.status]}
                    tone={shareStatusTones[recipient.status]}
                  />
                </span>
              </DashboardListRow>
            ))}
          </DashboardList>
        </SettingsCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SettingsCard
          icon={LinkIcon}
          title="Link"
          tone="blue"
        >
          <dl className="grid gap-2 text-sm">
            {[
              [
                "Expires",
                lookup.expiresAt === null
                  ? "Never"
                  : formatDate(lookup.expiresAt),
              ],
              [
                "Reminders sent",
                `${lookup.remindersSent} of ${lookup.maxReminders}`,
              ],
              ["Access code", lookup.accessCode ? "On" : "Off"],
              ["Template", lookup.templateName],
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
          icon={ClockCounterClockwiseIcon}
          title="Timeline"
          tone="golden"
        >
          <ol className="grid gap-3">
            {lookup.timeline.map((event) => (
              <li
                className="flex gap-3"
                key={`${event.label}-${event.at}`}
              >
                <EyeIcon
                  aria-hidden
                  className="mt-0.5 shrink-0 text-nox-noir/50"
                  size={iconSize.inline}
                  weight="bold"
                />
                <span className="grid">
                  <span className="font-title text-sm font-bold">
                    {event.label}
                  </span>
                  <time
                    className="text-xs text-nox-noir/60"
                    dateTime={new Date(event.at).toISOString()}
                  >
                    {formatDateTime(event.at)}
                  </time>
                </span>
              </li>
            ))}
          </ol>
        </SettingsCard>
      </div>
    </div>
  );
};

export default AdminSharingDetailView;
