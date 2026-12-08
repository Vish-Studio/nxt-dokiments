import { DocumentLogo } from "@/components/commons/document-logo/document-logo";
import { cn } from "@/lib/utils";
import type { DocumentLogoSource } from "@/types/branding";

export interface LogoPreviewStripProps {
  /**
   * Dims the logo while a replacement uploads. Only the logo: the caption
   * and title keep their contrast.
   */
  isDimmed?: boolean;
  logo: DocumentLogoSource;
  /** `light` for the white headers, `dark` for Modern's black band. */
  tone: "dark" | "light";
}

const toneClasses: Record<
  LogoPreviewStripProps["tone"],
  { box: string; caption: string; eyebrow: string; title: string }
> = {
  dark: {
    box: "border-nox-noir bg-nox-noir",
    caption: "Dark header (Modern)",
    eyebrow: "text-golden-harvest",
    title: "text-white",
  },
  light: {
    box: "border-steel-mist bg-base-100",
    caption: "Light header",
    eyebrow: "text-nox-noir",
    title: "text-nox-noir",
  },
};

/**
 * A mini document header showing the logo at the size it has on a document
 * on this screen, exactly as uploaded. Not a document, so no paper shadow.
 */
export const LogoPreviewStrip = ({
  isDimmed = false,
  logo,
  tone,
}: LogoPreviewStripProps) => {
  const classes = toneClasses[tone];

  return (
    // min-w-0 and one column, so the strip shrinks with a narrow card (320 px
    // phones, 200% zoom) instead of overflowing it.
    <figure className="logo-preview-strip grid min-w-0 grid-cols-1 gap-2">
      <figcaption className="font-title text-xs font-semibold uppercase tracking-wide text-nox-noir/60">
        {classes.caption}
      </figcaption>
      <div
        className={cn(
          "flex items-center justify-between gap-4 rounded-field border px-5 py-6",
          classes.box,
        )}
      >
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "font-title text-xs font-bold uppercase tracking-widest",
              classes.eyebrow,
            )}
          >
            Invoice
          </p>
          <p
            className={cn(
              "mt-1 truncate font-title text-lg font-bold",
              classes.title,
            )}
          >
            INV-2026-014
          </p>
        </div>
        <span
          className={cn(
            "flex shrink-0",
            isDimmed &&
              "opacity-50 transition-opacity motion-reduce:transition-none",
          )}
        >
          <DocumentLogo
            alt="Your logo"
            logo={logo}
            variant="standard"
          />
        </span>
      </div>
    </figure>
  );
};

export default LogoPreviewStrip;
