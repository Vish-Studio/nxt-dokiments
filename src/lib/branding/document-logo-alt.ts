/**
 * The alternative text for a document's logo: who it says sent the document.
 *
 * Uses the sender's name (`fromName`, or `partyOne` on an NDA), or the
 * person's name on a CV, followed by " logo". Falls back to "Company logo"
 * when there is no name, so the image is never unlabelled. Computed once in
 * app code and handed to both renderers, because the engine core never reads
 * field keys.
 *
 * @example
 * documentLogoAlt("invoice", { fromName: "Kestrel Studio" }); // "Kestrel Studio logo"
 */
export const documentLogoAlt = (
  documentType: string,
  values: Readonly<Record<string, unknown>>,
) => {
  const keys = documentType === "cv" ? ["fullName"] : ["fromName", "partyOne"];
  const name = keys
    .map((key) => values[key])
    .find(
      (value): value is string =>
        typeof value === "string" && Boolean(value.trim()),
    );

  return name ? `${name.trim()} logo` : "Company logo";
};
