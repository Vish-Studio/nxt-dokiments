import type { AdminStatusTone } from "@/lib/admin/status-tone";
import type { FeedbackEntry, FeedbackType } from "@/types/feedback";

/** Words for each feedback type, as the inbox shows them. */
export const feedbackTypeLabels: Record<FeedbackType, string> = {
  feedback: "Feedback",
  problem: "Problem",
};

/** Pill colour for each feedback type: problems red, everything else blue. */
export const feedbackTypeTones: Record<FeedbackType, AdminStatusTone> = {
  feedback: "info",
  problem: "error",
};

/**
 * Inbox order.
 * - `newest`: most recent first (the default).
 * - `oldest`: oldest first, to work through a backlog.
 */
export type FeedbackSort = "newest" | "oldest";

/** What the inbox is filtered by. */
export type FeedbackFilter = {
  /** Words to find in the message, name or email. Case-insensitive; blank matches all. */
  query: string;
  sort: FeedbackSort;
  type: FeedbackType | "all";
};

/**
 * The messages the inbox shows, filtered and sorted.
 *
 * @param entries - Every message. Not mutated.
 *
 * @example
 * filterFeedback(entries, { query: "pdf", sort: "newest", type: "problem" });
 */
export const filterFeedback = (
  entries: readonly FeedbackEntry[],
  { query, sort, type }: FeedbackFilter,
): FeedbackEntry[] => {
  const words = query.trim().toLowerCase();

  return entries
    .filter(
      (entry) =>
        (type === "all" || entry.type === type) &&
        (!words ||
          [entry.message, entry.email, entry.displayName].some((value) =>
            value.toLowerCase().includes(words),
          )),
    )
    .sort((a, b) =>
      sort === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt,
    );
};

/**
 * How many messages arrived at or after a moment.
 *
 * @param since - Epoch milliseconds.
 */
export const countFeedbackSince = (
  entries: readonly FeedbackEntry[],
  since: number,
): number => entries.filter((entry) => entry.createdAt >= since).length;
