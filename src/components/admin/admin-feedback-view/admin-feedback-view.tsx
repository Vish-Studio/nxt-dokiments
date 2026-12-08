"use client";

import { ChatCircleTextIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { AdminFeedbackMessage } from "@/components/admin/admin-feedback-message/admin-feedback-message";
import { AdminQueryState } from "@/components/admin/admin-query-state/admin-query-state";
import { AdminStatTile } from "@/components/admin/admin-stat-tile/admin-stat-tile";
import { AdminStatusPill } from "@/components/admin/admin-status-pill/admin-status-pill";
import CollectionToolbar from "@/components/commons/collection-toolbar/collection-toolbar";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { SidePanel } from "@/components/commons/side-panel/side-panel";
import { TabMenu } from "@/components/commons/tab-menu/tab-menu";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { SettingsCard } from "@/components/dashboard/settings-card/settings-card";
import { useAdminFeedbackQuery } from "@/hooks/queries/use-admin";
import {
  countFeedbackSince,
  type FeedbackSort,
  feedbackTypeLabels,
  feedbackTypeTones,
  filterFeedback,
} from "@/lib/admin/feedback/feedback-inbox";
import { formatCount, formatDateTime, pluralise } from "@/lib/admin/format";
import { iconSize } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { FeedbackType } from "@/types/feedback";

const WEEK_MS = 7 * 24 * 3_600_000;

const columns = [
  { className: "col-span-9", label: "Message" },
  { className: "col-span-3 text-right", label: "Sent" },
];

/**
 * The admin Feedback inbox: what people send from the app's feedback form.
 *
 * Four totals, then type tabs and a search-and-sort toolbar over a
 * `DashboardList` of messages. On desktop the selected message sits in a
 * reading pane beside the list; on phones a row opens it in a `SidePanel`, so
 * the list never scrolls away under a long message.
 *
 * Real data from `GET /api/admin/feedback`. Feedback is append-only, so there
 * is no status to change.
 */
export const AdminFeedbackView = () => {
  const feedback = useAdminFeedbackQuery();
  const [type, setType] = useState<FeedbackType | "all">("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<FeedbackSort>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const entries = useMemo(() => feedback.data ?? [], [feedback.data]);
  const visible = useMemo(
    () => filterFeedback(entries, { query: search, sort, type }),
    [entries, search, sort, type],
  );
  // Falls back to the first visible message, so changing a filter never leaves an empty reading pane.
  const selected =
    visible.find((entry) => entry.id === selectedId) ?? visible[0];
  const problems = entries.filter((entry) => entry.type === "problem").length;

  return (
    <AdminQueryState
      errorTitle="We couldn't load feedback"
      isError={feedback.isError}
      isPending={feedback.isPending}
      loadingMessage="Loading feedback"
      onRetry={() => void feedback.refetch()}
    >
      <div className="admin-feedback-view grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <AdminStatTile
            label="All messages"
            note="Since launch"
            toneClassName="bg-golden-harvest"
            value={formatCount(entries.length)}
          />
          <AdminStatTile
            label="Last 7 days"
            note={`As of ${formatDateTime(feedback.dataUpdatedAt)}`}
            toneClassName="bg-play-teal"
            value={formatCount(
              countFeedbackSince(entries, feedback.dataUpdatedAt - WEEK_MS),
            )}
          />
          <AdminStatTile
            label="Problems"
            note="Something didn't work"
            toneClassName="bg-play-pink"
            value={formatCount(problems)}
          />
          <AdminStatTile
            label="Feedback"
            note="Ideas and praise"
            toneClassName="bg-play-blue"
            value={formatCount(entries.length - problems)}
          />
        </div>

        <div className="grid gap-3">
          <TabMenu
            ariaLabel="Filter feedback by type"
            className="self-start"
            items={[
              { badge: formatCount(entries.length), id: "all", label: "All" },
              {
                badge: formatCount(problems),
                id: "problem",
                label: "Problems",
              },
              {
                badge: formatCount(entries.length - problems),
                id: "feedback",
                label: "Feedback",
              },
            ]}
            onChange={(id) => setType(id as FeedbackType | "all")}
            value={type}
          />
          <CollectionToolbar
            appearance="compact"
            ariaLabel="Search and sort feedback"
            canReset={Boolean(search) || sort !== "newest"}
            onReset={() => {
              setSearch("");
              setSort("newest");
            }}
            onSearch={setSearch}
            onSort={(value) => setSort(value as FeedbackSort)}
            resultLabel={pluralise(visible.length, "message")}
            search={search}
            searchLabel="Search feedback"
            searchPlaceholder="Search messages, names or emails"
            sort={sort}
            sortOptions={[
              { label: "Newest first", value: "newest" },
              { label: "Oldest first", value: "oldest" },
            ]}
          />
        </div>

        {visible.length === 0 || !selected ? (
          <EmptyState
            description={
              entries.length === 0
                ? "Messages from the app's feedback form will appear here."
                : "Try another word, or another tab."
            }
            icon={
              <ChatCircleTextIcon
                aria-hidden
                size={iconSize.feature}
                weight="bold"
              />
            }
            title={
              entries.length === 0 ? "No feedback yet" : "No matching messages"
            }
          />
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <DashboardList columns={columns}>
              {visible.map((entry) => {
                const isSelected = entry.id === selected.id;

                return (
                  <DashboardListRow
                    className={cn(isSelected && "lg:bg-base-200")}
                    key={entry.id}
                    onSelect={() => {
                      setSelectedId(entry.id);
                      setIsPanelOpen(true);
                    }}
                    selectLabel={`Read message from ${entry.displayName}`}
                  >
                    <span className="pointer-events-none relative z-10 grid min-w-0 gap-1 sm:col-span-9">
                      <span className="flex min-w-0 items-center gap-2">
                        <b className="truncate font-title text-sm text-nox-noir">
                          {entry.displayName}
                        </b>
                        <AdminStatusPill
                          label={feedbackTypeLabels[entry.type]}
                          tone={feedbackTypeTones[entry.type]}
                        />
                      </span>
                      <span className="line-clamp-2 text-sm text-nox-noir/70">
                        {entry.message}
                      </span>
                    </span>
                    <time
                      className="pointer-events-none relative z-10 text-xs text-nox-noir/60 sm:col-span-3 sm:text-right"
                      dateTime={new Date(entry.createdAt).toISOString()}
                    >
                      {formatDateTime(entry.createdAt)}
                    </time>
                  </DashboardListRow>
                );
              })}
            </DashboardList>

            <SettingsCard
              className="hidden lg:sticky lg:top-24 lg:block"
              icon={ChatCircleTextIcon}
              title="Message"
              tone={selected.type === "problem" ? "pink" : "blue"}
            >
              <AdminFeedbackMessage entry={selected} />
            </SettingsCard>
          </div>
        )}

        {selected ? (
          <div className="lg:hidden">
            <SidePanel
              ariaLabel={`Message from ${selected.displayName}`}
              onClose={() => setIsPanelOpen(false)}
              open={isPanelOpen}
              title="Message"
              tone={selected.type === "problem" ? "pink" : "blue"}
            >
              <div className="p-5 sm:p-6">
                <AdminFeedbackMessage entry={selected} />
              </div>
            </SidePanel>
          </div>
        ) : null}
      </div>
    </AdminQueryState>
  );
};

export default AdminFeedbackView;
