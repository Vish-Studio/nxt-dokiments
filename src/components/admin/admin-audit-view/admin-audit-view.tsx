"use client";

import { ClockCounterClockwiseIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { AdminQueryState } from "@/components/admin/admin-query-state/admin-query-state";
import { Button } from "@/components/commons/button/button";
import CollectionToolbar from "@/components/commons/collection-toolbar/collection-toolbar";
import { EmptyState } from "@/components/commons/empty-state/empty-state";
import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { DashboardListRow } from "@/components/dashboard/dashboard-list-row/dashboard-list-row";
import { useAdminAuditQuery } from "@/hooks/queries/use-admin-audit";
import { formatDateTime, pluralise } from "@/lib/admin/format";
import { iconSize } from "@/lib/icons";
import { cn } from "@/lib/utils";
import type { AdminAuditArea } from "@/types/admin";

const areas: AdminAuditArea[] = [
  "Feedback",
  "Invoices",
  "Newsletter",
  "Plans",
  "System",
  "Users",
];

const areaToneClassNames: Record<AdminAuditArea, string> = {
  Feedback: "bg-golden-harvest/45",
  Invoices: "bg-play-purple/45",
  Newsletter: "bg-play-pink/45",
  Plans: "bg-play-teal/45",
  System: "bg-base-200",
  Users: "bg-play-blue/45",
};

const columns = [
  { className: "col-span-2", label: "When" },
  { className: "col-span-3", label: "Administrator" },
  { className: "col-span-4", label: "Action" },
  { className: "col-span-3 text-right", label: "Area" },
];

/**
 * The admin Audit log: every admin request, newest first, searchable and
 * filterable by area and administrator.
 *
 * Real data from `GET /api/admin/audit`, 50 entries a page with Load older
 * entries for the rest. Search and the administrator filter work on the pages
 * loaded so far. Destructive actions are in red.
 */
export const AdminAuditView = () => {
  const audit = useAdminAuditQuery();
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("all");
  const [admin, setAdmin] = useState("all");

  const entries = useMemo(
    () => audit.data?.pages.flatMap((page) => page.entries) ?? [],
    [audit.data],
  );
  const admins = useMemo(
    () => [...new Set(entries.map((entry) => entry.adminName))].sort(),
    [entries],
  );

  const query = search.trim().toLowerCase();
  const visible = entries.filter(
    (entry) =>
      (area === "all" || entry.area === area) &&
      (admin === "all" || entry.adminName === admin) &&
      (!query ||
        `${entry.action} ${entry.target}`.toLowerCase().includes(query)),
  );

  return (
    <AdminQueryState
      errorTitle="We couldn't load the audit log"
      isError={audit.isError && !audit.isFetchNextPageError}
      isPending={audit.isPending}
      loadingMessage="Loading the audit log"
      onRetry={() => void audit.refetch()}
    >
      <div className="admin-audit-view grid gap-2">
        <div className="mt-2">
          <CollectionToolbar
            appearance="compact"
            ariaLabel="Search and filter the audit log"
            canReset={Boolean(search) || area !== "all" || admin !== "all"}
            filterStyle="chips"
            filters={[
              {
                defaultValue: "all",
                id: "area",
                label: "Area",
                onChange: setArea,
                options: [
                  { label: "All areas", value: "all" },
                  ...areas.map((value) => ({ label: value, value })),
                ],
                value: area,
              },
              {
                defaultValue: "all",
                id: "admin",
                label: "Administrator",
                onChange: setAdmin,
                options: [
                  { label: "Everyone", value: "all" },
                  ...admins.map((value) => ({ label: value, value })),
                ],
                value: admin,
              },
            ]}
            onReset={() => {
              setSearch("");
              setArea("all");
              setAdmin("all");
            }}
            onSearch={setSearch}
            onSort={() => undefined}
            resultLabel={pluralise(visible.length, "action")}
            search={search}
            searchLabel="Search the audit log"
            searchPlaceholder="Search actions or targets"
            sort="newest"
            sortOptions={[{ label: "Newest first", value: "newest" }]}
          />
        </div>

        {visible.length === 0 ? (
          <EmptyState
            description={
              entries.length === 0
                ? "Admin requests are recorded here as they happen."
                : "Try another word, or clear the filters."
            }
            icon={
              <ClockCounterClockwiseIcon
                aria-hidden
                size={iconSize.feature}
                weight="bold"
              />
            }
            title={
              entries.length === 0
                ? "Nothing recorded yet"
                : "No matching actions"
            }
          />
        ) : (
          <DashboardList
            columns={columns}
            ordered
          >
            {visible.map((entry) => (
              <DashboardListRow key={entry.id}>
                <time
                  className="text-sm text-nox-noir/70 sm:col-span-2"
                  dateTime={new Date(entry.at).toISOString()}
                >
                  {formatDateTime(entry.at)}
                </time>
                <span className="text-sm sm:col-span-3">{entry.adminName}</span>
                <span className="min-w-0 sm:col-span-4">
                  <span
                    className={cn(
                      "block font-title text-sm font-bold",
                      entry.isDestructive && "text-error",
                    )}
                  >
                    {entry.action}
                  </span>
                  <span className="block truncate text-xs text-nox-noir/60">
                    {entry.target}
                  </span>
                </span>
                <span className="sm:col-span-3 sm:text-right">
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-field px-2 text-xs font-semibold",
                      areaToneClassNames[entry.area],
                    )}
                  >
                    {entry.area}
                  </span>
                </span>
              </DashboardListRow>
            ))}
          </DashboardList>
        )}

        {audit.hasNextPage ? (
          <Button
            className="justify-self-center"
            disabled={audit.isFetchingNextPage}
            onClick={() => void audit.fetchNextPage()}
            variant="secondary"
          >
            {audit.isFetchingNextPage ? "Loading" : "Load older entries"}
          </Button>
        ) : null}
        {audit.isFetchNextPageError ? (
          <p
            className="text-center text-sm text-error"
            role="alert"
          >
            We couldn&apos;t load older entries. Try again.
          </p>
        ) : null}
      </div>
    </AdminQueryState>
  );
};

export default AdminAuditView;
