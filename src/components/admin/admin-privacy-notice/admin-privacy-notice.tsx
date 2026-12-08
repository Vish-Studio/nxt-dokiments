import { ShieldCheckIcon } from "@phosphor-icons/react/dist/ssr";
import type { ReactNode } from "react";

import { iconSize } from "@/lib/icons";

export interface AdminPrivacyNoticeProps {
  /** The rule this page follows, in one or two short sentences. */
  children: ReactNode;
  /** The bold lead-in ("Overview only."). */
  title: string;
}

/**
 * Says what an admin page deliberately does not show, and why, so nobody goes
 * looking for a way round it. Teal, so it never reads as the golden
 * sample-data notice. The reasons are written up in `docs/admin-portal.md`
 * ("Privacy").
 */
export const AdminPrivacyNotice = ({
  children,
  title,
}: AdminPrivacyNoticeProps) => (
  <p
    className="admin-privacy-notice flex items-start gap-3 rounded-box border border-play-teal bg-play-teal/15 px-4 py-3 text-sm leading-6 text-nox-noir"
    role="note"
  >
    <ShieldCheckIcon
      aria-hidden
      className="mt-0.5 shrink-0"
      size={iconSize.control}
      weight="bold"
    />
    <span>
      <b className="font-title">{title}</b> {children}
    </span>
  </p>
);

export default AdminPrivacyNotice;
