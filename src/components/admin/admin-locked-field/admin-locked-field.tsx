import { LockSimpleIcon } from "@phosphor-icons/react/dist/ssr";

import { iconSize } from "@/lib/icons";

export interface AdminLockedFieldProps {
  /** The field's name, as the form would label it ("Invoice number"). */
  label: string;
  /** Why it can't be edited here ("Filled for each subscriber"). */
  reason: string;
}

/**
 * Stands in for a form field the admin can't edit because the system fills
 * it, in `TemplateForm`'s `fieldSlots`. Looks like a quiet, read-only input so
 * the form keeps its shape.
 */
export const AdminLockedField = ({ label, reason }: AdminLockedFieldProps) => (
  <div className="admin-locked-field grid gap-2">
    <span className="font-title text-sm font-semibold text-nox-noir">
      {label}
    </span>
    <span className="flex min-h-11 items-center gap-2 rounded-field border border-dashed border-steel-mist bg-base-200/60 px-3 text-sm text-nox-noir/70">
      <LockSimpleIcon
        aria-hidden
        className="shrink-0"
        size={iconSize.inline}
        weight="bold"
      />
      {reason}
    </span>
  </div>
);

export default AdminLockedField;
