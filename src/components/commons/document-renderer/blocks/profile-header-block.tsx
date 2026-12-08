import {
  EnvelopeSimpleIcon,
  GlobeSimpleIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";

import { DocumentLogo } from "@/components/commons/document-logo/document-logo";
import type {
  ResolvedContact,
  ResolvedProfileHeader,
} from "@/lib/template-engine";
import { cn } from "@/lib/utils";

import type { SidebarRenderContext } from "../render-context";

export interface ProfileHeaderBlockProps {
  context: SidebarRenderContext;
  header: ResolvedProfileHeader;
}

const contactIcons: Record<ResolvedContact["kind"], Icon> = {
  email: EnvelopeSimpleIcon,
  location: MapPinIcon,
  phone: PhoneIcon,
  website: GlobeSimpleIcon,
};

/**
 * The CV's header: an avatar placeholder, the name, the job title and the
 * filled contact lines, with the document's logo when it has one (far right
 * from `sm` up and in print, on its own row above on phones and compact).
 * Uses the server-safe Phosphor icons, so it renders as a server component.
 */
export const ProfileHeaderBlock = ({
  context,
  header,
}: ProfileHeaderBlockProps) => {
  const isCompact = context.options.density === "compact";
  const isPrint = context.options.layout === "print";
  const { classes } = context;
  const { logo } = header;

  const row = (
    <div
      className={cn(
        "flex items-center",
        isCompact ? "gap-3" : "gap-5",
        logo &&
          (isPrint ? "min-w-0 flex-1" : !isCompact && "min-w-0 sm:flex-1"),
      )}
    >
      {/* Stands in for the profile photo until photo uploads are supported. */}
      <div
        aria-hidden
        className={cn(
          "cv-avatar-placeholder flex shrink-0 items-center justify-center rounded-full",
          isCompact ? "size-14" : "size-24",
          classes.avatar,
        )}
      >
        <UserIcon
          className={isCompact ? "size-7" : "size-12"}
          weight="fill"
        />
      </div>
      <div className="min-w-0 flex-1">
        <h2
          className={cn(
            classes.name,
            header.name.isEmpty && "italic opacity-40",
            isCompact && "text-xl!",
          )}
        >
          {header.name.text}
        </h2>
        <p
          className={cn(
            "mt-1",
            classes.jobTitle,
            header.jobTitle.isEmpty && "italic opacity-40",
            isCompact && "text-xs!",
          )}
        >
          {header.jobTitle.text}
        </p>
        {header.contacts.length ? (
          <ul
            className={cn(
              "cv-contact-list mt-3 flex flex-wrap gap-x-4 gap-y-1",
              isCompact ? "text-[11px]" : "text-xs",
              classes.contact,
            )}
          >
            {header.contacts.map((contact) => {
              const ContactIcon = contactIcons[contact.kind];

              return (
                <li
                  className="flex min-w-0 items-center gap-1.5"
                  key={contact.kind}
                >
                  <ContactIcon
                    aria-hidden
                    className="shrink-0"
                    size={14}
                  />
                  <span className="break-all">{contact.text}</span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );

  if (!logo) {
    return (
      <header
        className={cn("cv-header", classes.header, isCompact && "px-5! py-4!")}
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
        classes.header,
        isCompact && "px-5! py-4!",
        isPrint
          ? "flex flex-row-reverse items-center gap-5"
          : isCompact
            ? "flex flex-col gap-3"
            : "flex flex-col gap-4 sm:flex-row-reverse sm:items-center sm:gap-5",
      )}
    >
      <DocumentLogo
        alt={logo.alt}
        className={
          isPrint ? undefined : isCompact ? "self-end" : "self-end sm:self-auto"
        }
        density={context.options.density}
        layout={context.options.layout}
        logo={{ height: logo.height, url: logo.src, width: logo.width }}
        variant="cv"
      />
      {row}
    </header>
  );
};

export default ProfileHeaderBlock;
