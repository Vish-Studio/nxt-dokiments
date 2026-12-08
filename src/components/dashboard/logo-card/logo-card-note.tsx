import { InfoIcon } from "@phosphor-icons/react";

import { iconSize } from "@/lib/icons";

/**
 * The Logo card's help note, shown in every state, so the rule is clear
 * before and after an upload: only new documents get the logo.
 */
export const LogoCardNote = () => (
  <p className="logo-card-note flex items-start gap-3 rounded-field bg-play-blue/25 px-4 py-3.5 text-sm leading-5 text-nox-noir/80">
    <InfoIcon
      aria-hidden
      className="mt-0.5 shrink-0 text-nox-noir"
      size={iconSize.control}
      weight="bold"
    />
    Only documents you create from now on get your logo. Documents you have
    already made keep how they look.
  </p>
);

export default LogoCardNote;
