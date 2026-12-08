import { formatDate } from "@/lib/admin/format";
import type { AdminStatusTone } from "@/lib/admin/status-tone";

/**
 * Whether something an admin publishes is out yet.
 * - `draft`: saved but not published.
 * - `scheduled`: published, with a start day still ahead.
 * - `live`: published and inside its dates (or it has none).
 * - `ended`: published, but its last day has passed.
 */
export type ScheduleStatus = "draft" | "ended" | "live" | "scheduled";

/**
 * Published or not, as an admin sets it. The dates then decide the
 * {@link ScheduleStatus}.
 */
export type PublishState = "draft" | "published";

/**
 * Today as a local `YYYY-MM-DD` key, the format `<input type="date">` uses, so
 * schedule dates compare as plain strings.
 *
 * @param now - Epoch milliseconds; defaults to the current time.
 */
export const toDayKey = (now: number = Date.now()): string => {
  const date = new Date(now);
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * A `YYYY-MM-DD` key as dd/mm/yy, read as a local date so the day never shifts.
 *
 * @example
 * formatDayKey("2026-12-15"); // "15/12/26"
 */
export const formatDayKey = (day: string): string => {
  const [year, month, date] = day.split("-").map(Number);

  return formatDate(new Date(year, month - 1, date).getTime());
};

/**
 * Where a published item stands on a given day. Status is derived, never
 * stored, so a scheduled item goes live on its start day by itself.
 *
 * @param item - Its state and optional first and last days (`""` for none).
 * @param today - `YYYY-MM-DD`, from {@link toDayKey}.
 *
 * @example
 * getScheduleStatus({ from: "2026-12-15", state: "published", until: "" }, "2026-11-28"); // "scheduled"
 */
export const getScheduleStatus = (
  item: { from: string; state: PublishState; until: string },
  today: string,
): ScheduleStatus => {
  if (item.state === "draft") return "draft";
  if (item.until && item.until < today) return "ended";
  if (item.from && item.from > today) return "scheduled";

  return "live";
};

/** Words for each {@link ScheduleStatus}. */
export const scheduleStatusLabels: Record<ScheduleStatus, string> = {
  draft: "Draft",
  ended: "Ended",
  live: "Live",
  scheduled: "Scheduled",
};

/** Pill colour for each {@link ScheduleStatus}: live is green, waiting golden, the rest grey. */
export const scheduleStatusTones: Record<ScheduleStatus, AdminStatusTone> = {
  draft: "neutral",
  ended: "neutral",
  live: "success",
  scheduled: "warning",
};
