import type { ReactNode } from "react";

export interface AdminFormSectionProps {
  children: ReactNode;
  /** Step number shown in the black circle (1, 2, 3). */
  number: number;
  title: string;
}

/**
 * One numbered part of an admin editor form ("1 Words"), as a `fieldset` so
 * screen readers announce the group name with each field.
 */
export const AdminFormSection = ({
  children,
  number,
  title,
}: AdminFormSectionProps) => (
  <fieldset className="admin-form-section grid min-w-0 gap-4">
    <legend className="mb-4 flex items-center gap-2.5 font-title text-lg font-bold text-nox-noir">
      <span className="grid size-7 place-items-center rounded-full bg-nox-noir text-sm text-white">
        {number}
      </span>
      {title}
    </legend>
    {children}
  </fieldset>
);

export default AdminFormSection;
