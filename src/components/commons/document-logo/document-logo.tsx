"use client";

import { useEffect, useRef, useState } from "react";

import { isRenderableLogoSrc } from "@/lib/branding/logo-paths";
import { cn } from "@/lib/utils";
import type { DocumentLogoSource } from "@/types/branding";

export interface DocumentLogoProps {
  /** Who the logo says sent the document (see `documentLogoAlt`); never empty on a document. */
  alt: string;
  /** Alignment only (the CV's stacked row uses `self-end`); never a size. */
  className?: string;
  /** `compact` for thumbnails and narrow previews. Defaults to `default`. */
  density?: "compact" | "default";
  /**
   * `print` for the 794 px PDF node, which never uses breakpoint classes
   * (they follow the viewport, not the node). Defaults to `responsive`.
   */
  layout?: "print" | "responsive";
  /** The logo's URL (or inline data URL while a PDF is captured) and its size in pixels. */
  logo: DocumentLogoSource;
  /** Which header it sits in: the CV's box is taller. */
  variant: "cv" | "standard";
}

/**
 * The box each header gives a logo. The image keeps its own ratio and scales
 * down until it fits both limits; it never stretches, crops or scales up.
 * Print wins over compact, and neither uses `sm:` classes.
 */
const boxClassName: Record<
  DocumentLogoProps["variant"],
  Record<"compact" | "print" | "responsive", string>
> = {
  cv: {
    compact: "max-h-8 max-w-28",
    print: "max-h-16 max-w-44",
    responsive: "max-h-8 max-w-28 sm:max-h-16 sm:max-w-44",
  },
  standard: {
    compact: "max-h-8 max-w-28",
    print: "max-h-12 max-w-44",
    responsive: "max-h-8 max-w-28 sm:max-h-12 sm:max-w-44",
  },
};

/**
 * A document's logo, as uploaded: no plate, border, shadow or filter. Only
 * the corners are softened (`rounded-md`), which shows on logos with an
 * opaque background and does nothing to transparent ones.
 *
 * Renders nothing for a source that isn't a same-origin logo URL or an inline
 * image, and nothing once the image fails to load (including a failure that
 * happened before hydration, which never reaches `onError`): a broken logo
 * draws nothing, with no icon, alt text or reserved space.
 */
export const DocumentLogo = ({
  alt,
  className,
  density = "default",
  layout = "responsive",
  logo,
  variant,
}: DocumentLogoProps) => {
  const image = useRef<HTMLImageElement>(null);
  // Keyed by URL, so a new logo gets a fresh chance to load.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    const element = image.current;

    if (element?.complete && element.naturalWidth === 0) {
      setFailedUrl(logo.url);
    }
  }, [logo.url]);

  if (failedUrl === logo.url || !isRenderableLogoSrc(logo.url)) return null;

  const box =
    layout === "print"
      ? "print"
      : density === "compact"
        ? "compact"
        : "responsive";

  return (
    // A plain img, not next/image: the PDF capture needs the exact src it was
    // given (an inline data URL), which the image optimiser would rewrite.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={alt}
      className={cn(
        "document-logo block h-auto w-auto shrink-0 rounded-md object-contain object-right",
        boxClassName[variant][box],
        className,
      )}
      draggable={false}
      height={logo.height}
      onError={() => setFailedUrl(logo.url)}
      ref={image}
      src={logo.url}
      width={logo.width}
    />
  );
};

export default DocumentLogo;
