import { EnvelopeSimpleIcon, UserIcon } from "@phosphor-icons/react";

import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import { Avatar } from "@/components/commons/avatar/avatar";
import { LinkButton } from "@/components/commons/link-button/link-button";
import { formatDateTime } from "@/lib/admin/format";
import {
  feedbackTypeLabels,
  feedbackTypeTones,
} from "@/lib/admin/feedback/feedback-inbox";
import { iconSize } from "@/lib/icons";
import type { FeedbackEntry } from "@/types/feedback";

export interface AdminFeedbackMessageProps {
  entry: FeedbackEntry;
}

/**
 * One feedback message in full: who sent it, when and from which page, the
 * message, and the two things an admin does next (reply, open the account).
 *
 * Content only, so the inbox can put it in its reading pane on desktop and in
 * a `SidePanel` on phones. Replying opens the admin's email app, addressed to
 * the sender, because the app has no outbound support inbox.
 */
export const AdminFeedbackMessage = ({ entry }: AdminFeedbackMessageProps) => (
  <article className="admin-feedback-message grid gap-5">
    <header className="flex items-center gap-3">
      <Avatar
        className="bg-play-blue text-nox-noir"
        name={entry.displayName}
        size="md"
      />
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-title text-lg font-bold text-nox-noir">
          {entry.displayName}
        </h3>
        <p className="truncate text-sm text-nox-noir/70">{entry.email}</p>
      </div>
      <AdminStatusPill
        label={feedbackTypeLabels[entry.type]}
        tone={feedbackTypeTones[entry.type]}
      />
    </header>

    <p className="rounded-box bg-base-200 p-4 text-base leading-7 whitespace-pre-line text-nox-noir sm:p-5">
      {entry.message}
    </p>

    <dl className="grid gap-2 text-sm">
      {[
        ["Sent", formatDateTime(entry.createdAt)],
        ["From page", entry.path || "Not recorded"],
      ].map(([term, value]) => (
        <div
          className="flex justify-between gap-3 rounded-field bg-base-200 px-3 py-2.5"
          key={term}
        >
          <dt className="text-nox-noir/70">{term}</dt>
          <dd className="truncate font-title font-bold text-nox-noir">
            {value}
          </dd>
        </div>
      ))}
    </dl>

    <div className="flex flex-wrap gap-2">
      <LinkButton
        href={`mailto:${entry.email}?subject=${encodeURIComponent("Your feedback to Dokiments")}`}
        icon={
          <EnvelopeSimpleIcon
            aria-hidden
            size={iconSize.control}
            weight="bold"
          />
        }
        iconPosition="left"
        size="md"
        variant="primary"
      >
        Reply by email
      </LinkButton>
      <LinkButton
        href={`/admin/users/${entry.uid}`}
        icon={
          <UserIcon
            aria-hidden
            size={iconSize.control}
            weight="bold"
          />
        }
        iconPosition="left"
        size="md"
        variant="outline"
      >
        Open account
      </LinkButton>
    </div>
  </article>
);

export default AdminFeedbackMessage;
