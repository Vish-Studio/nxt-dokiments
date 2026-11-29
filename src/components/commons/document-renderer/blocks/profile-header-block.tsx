import {
  EnvelopeSimpleIcon,
  GlobeSimpleIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from "@phosphor-icons/react/ssr";
import type { Icon } from "@phosphor-icons/react";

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
 * filled contact lines. Uses the server-safe Phosphor icons, so it renders
 * as a server component.
 */
export const ProfileHeaderBlock = ({
  context,
  header,
}: ProfileHeaderBlockProps) => {
  const isCompact = context.options.density === "compact";
  const { classes } = context;

  return (
    <header
      className={cn("cv-header", classes.header, isCompact && "px-5! py-4!")}
    >
      <div className={cn("flex items-center", isCompact ? "gap-3" : "gap-5")}>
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
    </header>
  );
};

export default ProfileHeaderBlock;
