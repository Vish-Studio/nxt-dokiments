import { useId } from "react";

export interface LogoVisibilityToggleProps {
  /** Whether the logo is drawn on the document. */
  checked: boolean;
  /** Called with the new state when the user flips the switch. */
  onChange: (checked: boolean) => void;
}

/**
 * Switch in the document editor that shows or hides the company logo on this
 * document. Hiding never removes the logo the document was created with, so
 * it can be turned back on at any time. Render it only when the document has
 * a logo to show.
 */
export const LogoVisibilityToggle = ({
  checked,
  onChange,
}: LogoVisibilityToggleProps) => {
  const inputId = useId();
  const helperId = useId();

  return (
    <div className="logo-visibility-toggle flex items-start justify-between gap-4 rounded-box border border-steel-mist bg-base-100 p-4">
      <div className="grid gap-1">
        <label
          className="font-title text-sm font-semibold text-nox-noir"
          htmlFor={inputId}
        >
          Show my logo
        </label>
        <p
          className="text-sm leading-6 text-nox-noir/65"
          id={helperId}
        >
          Turn off to leave the logo off this document only.
        </p>
      </div>
      <input
        aria-describedby={helperId}
        checked={checked}
        className="toggle toggle-primary mt-1 shrink-0"
        id={inputId}
        onChange={(event) => onChange(event.target.checked)}
        role="switch"
        type="checkbox"
      />
    </div>
  );
};
