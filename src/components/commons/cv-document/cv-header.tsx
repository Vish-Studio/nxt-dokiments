import { DocumentLogo } from "@/components/commons/document-logo/document-logo";
import { documentLogoAlt } from "@/lib/branding/document-logo-alt";
import { cn } from "@/lib/utils";
import type { DocumentLogoSource } from "@/types/branding";

import { CvAvatarPlaceholder } from "./cv-avatar-placeholder";
import { CvContactList } from "./cv-contact-list";
import type { CvStyleConfig } from "./cv-style-config";

interface Props {
  config: CvStyleConfig;
  isCompact: boolean;
  /** `print` keeps the logo on the name's row at every viewport width. */
  layout?: "print" | "responsive";
  /**
   * The CV's frozen logo. It sits far right on the name's row from `sm` up
   * and in print, and on its own row above the name on phones and in compact
   * previews. Without one, the header is exactly what it was before logos.
   */
  logo?: DocumentLogoSource;
  namePlaceholder?: string;
  titlePlaceholder?: string;
  values: Record<string, string>;
}

export const CvHeader = ({
  config,
  isCompact,
  layout = "responsive",
  logo,
  namePlaceholder = "Your full name",
  titlePlaceholder = "Job title",
  values,
}: Props) => {
  const name = values.fullName?.trim();
  const jobTitle = values.jobTitle?.trim();
  const isPrint = layout === "print";

  const row = (
    <div
      className={cn(
        "flex items-center",
        isCompact ? "gap-3" : "gap-5",
        logo &&
          (isPrint ? "min-w-0 flex-1" : !isCompact && "min-w-0 sm:flex-1"),
      )}
    >
      <CvAvatarPlaceholder
        className={config.avatar}
        isCompact={isCompact}
      />
      <div className="min-w-0 flex-1">
        <h2
          className={cn(
            config.name,
            !name && "italic opacity-40",
            isCompact && "text-xl!",
          )}
        >
          {name || namePlaceholder}
        </h2>
        <p
          className={cn(
            "mt-1",
            config.jobTitle,
            !jobTitle && "italic opacity-40",
            isCompact && "text-xs!",
          )}
        >
          {jobTitle || titlePlaceholder}
        </p>
        <CvContactList
          className={config.contact}
          isCompact={isCompact}
          values={values}
        />
      </div>
    </div>
  );

  if (!logo) {
    return (
      <header
        className={cn("cv-header", config.header, isCompact && "px-5! py-4!")}
      >
        {row}
      </header>
    );
  }

  // The logo comes first in the DOM, so it is read before the name, as on a
  // letterhead; `flex-row-reverse` then draws it at the far right.
  return (
    <header
      className={cn(
        "cv-header",
        config.header,
        isCompact && "px-5! py-4!",
        isPrint
          ? "flex flex-row-reverse items-center gap-5"
          : isCompact
            ? "flex flex-col gap-3"
            : "flex flex-col gap-4 sm:flex-row-reverse sm:items-center sm:gap-5",
      )}
    >
      <DocumentLogo
        alt={documentLogoAlt("cv", values)}
        className={
          isPrint ? undefined : isCompact ? "self-end" : "self-end sm:self-auto"
        }
        density={isCompact ? "compact" : "default"}
        layout={layout}
        logo={logo}
        variant="cv"
      />
      {row}
    </header>
  );
};

export default CvHeader;
