/**
 * Document type IDs, such as `invoice` or `delivery-note`.
 *
 * Locked once a type is published, because documents, saved templates and
 * analytics refer to it.
 */
export const typeIdPattern = /^[a-z][a-z0-9-]{1,47}$/;

/** Template definition IDs. The seeded definitions use their type's slug. */
export const definitionIdPattern = /^[a-z][a-z0-9-]{1,47}$/;

/**
 * Theme IDs: letters only.
 *
 * A catalog ID is `{themeId}-{definitionId}`, and definition IDs may contain
 * hyphens, so a theme ID without hyphens is what lets a catalog ID split on
 * its first hyphen without ambiguity.
 */
export const themeIdPattern = /^[a-z]{2,24}$/;

/** Field keys and list item keys: camelCase, as every field key is today. */
export const fieldKeyPattern = /^[a-z][a-zA-Z0-9]{0,47}$/;

/** Block and form section IDs, unique within a definition. */
export const blockIdPattern = /^[a-z][a-zA-Z0-9-]{0,47}$/;

/**
 * Builds the ID of the catalog entry that offers a definition in a theme.
 *
 * It matches the template IDs used before the engine (`modern-invoice`), so
 * saved templates and documents that refer to those IDs keep working.
 *
 * @example
 * toCatalogId("modern", "invoice"); // "modern-invoice"
 */
export const toCatalogId = (themeId: string, definitionId: string) =>
  `${themeId}-${definitionId}`;

/**
 * Splits a catalog ID back into its theme and definition IDs.
 *
 * @returns The two IDs, or `null` when either part does not match its
 * pattern (for example an ID with no hyphen).
 *
 * @example
 * parseCatalogId("classic-statement-of-work");
 * // { definitionId: "statement-of-work", themeId: "classic" }
 */
export const parseCatalogId = (
  catalogId: string,
): { definitionId: string; themeId: string } | null => {
  const separator = catalogId.indexOf("-");

  if (separator === -1) {
    return null;
  }

  const themeId = catalogId.slice(0, separator);
  const definitionId = catalogId.slice(separator + 1);

  return themeIdPattern.test(themeId) && definitionIdPattern.test(definitionId)
    ? { definitionId, themeId }
    : null;
};
