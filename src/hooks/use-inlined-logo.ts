"use client";

import { useEffect, useState } from "react";

import { trackEvent } from "@/lib/analytics/track";
import type { DocumentLogoSource } from "@/types/branding";

/**
 * The document's logo as an inline image for the PDF capture, which must
 * never fetch an image itself (one failed fetch fails the whole export).
 *
 * Inlines once per logo while `open`. A success is kept for later exports; a
 * failure lasts only until the dialog closes, so one brief network error
 * doesn't leave the logo out of every later export in the session. Tracks
 * `logo_inline_failed` (with no URL) when it fails.
 *
 * @returns `isSettled` once the logo is inlined or known to be left out (or
 *   there is none), and `logo`, the logo to capture with its inline `url`, or
 *   `undefined` to capture without one.
 */
export const useInlinedLogo = ({
  inline,
  logo,
  open,
  templateId,
}: {
  /** Turns a logo URL into a data URL, or `null` on failure; never throws. */
  inline: (url: string) => Promise<string | null>;
  logo: DocumentLogoSource | undefined;
  open: boolean;
  /** For the failure event. */
  templateId: string | undefined;
}): { isSettled: boolean; logo: DocumentLogoSource | undefined } => {
  const [inlined, setInlined] = useState<{ src: string; url: string } | null>(
    null,
  );
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  const url = logo?.url;

  // Closing the dialog forgets a failure, so the next export tries again.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setFailedUrl(null);
  }

  const isInlined = Boolean(url) && inlined?.url === url;
  const isSettled = !url || isInlined || failedUrl === url;

  useEffect(() => {
    if (!open || !url || isSettled) return;

    let cancelled = false;

    inline(url).then((src) => {
      if (cancelled) return;

      if (src) {
        setInlined({ src, url });
      } else {
        setFailedUrl(url);
        trackEvent("logo_inline_failed", { template_id: templateId ?? "" });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [inline, isSettled, open, templateId, url]);

  return {
    isSettled,
    logo:
      logo && isInlined && inlined ? { ...logo, url: inlined.src } : undefined,
  };
};
