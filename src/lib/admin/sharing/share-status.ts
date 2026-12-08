import type { AdminStatusTone } from "@/lib/admin/status-tone";

/**
 * Where a shared document, or one of its recipients, stands.
 * - `awaiting`: sent for signature and not signed yet.
 * - `expired`: the link ran out before anyone signed.
 * - `received`: a view link that has been delivered.
 * - `signed`: every signer has signed.
 */
export type ShareActivityStatus =
  "awaiting" | "expired" | "received" | "signed";

/** Words for each status, in the app's existing wording ("Awaiting signature"). */
export const shareStatusLabels: Record<ShareActivityStatus, string> = {
  awaiting: "Awaiting signature",
  expired: "Expired",
  received: "Received",
  signed: "Signed",
};

/** Pill colour for each status, matching `EntryStatusPill` in the app. */
export const shareStatusTones: Record<ShareActivityStatus, AdminStatusTone> = {
  awaiting: "warning",
  expired: "neutral",
  received: "info",
  signed: "success",
};
