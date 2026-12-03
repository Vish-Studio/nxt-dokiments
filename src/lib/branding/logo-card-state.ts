import type { AccountBranding } from "@/types/branding";

import type { LogoRefusal } from "./logo-file";

/**
 * The inline alert the Logo card shows, one at a time:
 *
 * - `loadFailed`: the logo settings couldn't be loaded.
 * - `rateLimited`: too many uploads in the last hour.
 * - `refusal`: the file can't be used (caught in the browser or by the server).
 * - `removeFailed`: removing the logo failed; it is still in place.
 * - `uploadFailed`: the upload never completed or the server failed.
 */
export type LogoCardAlert =
  | { kind: "loadFailed" }
  | { kind: "rateLimited" }
  | { kind: "refusal"; refusal: LogoRefusal }
  | { kind: "removeFailed" }
  | { kind: "uploadFailed" };

/**
 * What the Logo card body shows:
 *
 * - `loading`: before the first answer.
 * - `empty`: no logo; the drop zone.
 * - `uploading`: the first upload is running, in the drop zone.
 * - `hasLogo`: the previews, the file facts and the buttons.
 * - `replacing`: an upload over an existing logo; the old previews stay, dimmed.
 */
export type LogoCardView =
  "empty" | "hasLogo" | "loading" | "replacing" | "uploading";

/**
 * Works out what the Logo card shows. Derived on every render, never stored,
 * so it can't drift from the query and mutations it comes from.
 *
 * An alert shows over whatever the card shows (a refused file leaves the
 * previous logo, or the drop zone, in place), and is hidden while an upload
 * runs, because that upload is the user's answer to it. A first load that
 * failed shows the `loadFailed` alert in place of the skeleton.
 *
 * @example
 * const { alert, view } = logoCardState({ alert, branding: query.data, isLoadError: query.isError, isUploading: upload.isPending });
 */
export const logoCardState = ({
  alert,
  branding,
  isLoadError = false,
  isUploading,
}: {
  /** The last alert the card was given, or `null`. */
  alert: LogoCardAlert | null;
  /** The account's branding, or `undefined` until it has loaded. */
  branding: AccountBranding | undefined;
  /** The branding read failed. */
  isLoadError?: boolean;
  isUploading: boolean;
}): { alert: LogoCardAlert | null; view: LogoCardView } => {
  if (!branding) {
    return {
      alert: alert ?? (isLoadError ? { kind: "loadFailed" } : null),
      view: "loading",
    };
  }
  if (isUploading) {
    return { alert: null, view: branding.logo ? "replacing" : "uploading" };
  }

  return { alert, view: branding.logo ? "hasLogo" : "empty" };
};
