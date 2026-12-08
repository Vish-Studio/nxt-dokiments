import type { BrandingLogo } from "@/lib/template-engine";
import type { DocumentBranding } from "@/types/branding";

/**
 * The logo the editor previews for the document being edited.
 *
 * - An existing document shows the logo it was created with, or none.
 * - A duplicate shows its source's logo, because the copy keeps it.
 * - A new draft shows the account's current logo while branding is on, which
 *   is what it will be created with.
 *
 * Derived, never stored: the server decides what a document freezes when it
 * is created, and this only predicts it for the preview.
 *
 * @returns The logo to preview, or `undefined` for none.
 */
export const editorLogo = ({
  activeDocument,
  brandingEnabled,
  currentLogo,
  duplicateSource,
}: {
  /** The saved document being edited, or `null` for a new draft or a duplicate. */
  activeDocument: { branding?: DocumentBranding } | null;
  brandingEnabled: boolean;
  /** The account's logo right now, if any. */
  currentLogo: BrandingLogo | undefined;
  /** The document being duplicated, or `null`. */
  duplicateSource: { branding?: DocumentBranding } | null;
}): BrandingLogo | undefined => {
  if (activeDocument) return activeDocument.branding?.logo;
  if (duplicateSource) return duplicateSource.branding?.logo;

  return brandingEnabled ? currentLogo : undefined;
};
