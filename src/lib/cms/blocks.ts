import type { CmsBlock } from "./types";

/**
 * A block as it comes from the JSON files (`_template`) or from Tina's GraphQL
 * (`__typename`, e.g. `PageBlocksFeatureTabs`), with the template name filled in.
 */
export const normalizeBlock = (
  raw: Record<string, unknown> | null | undefined,
): CmsBlock | null => {
  if (!raw) {
    return null;
  }

  const typename = typeof raw.__typename === "string" ? raw.__typename : "";
  const fromTypename = typename.replace(/^[A-Z][a-z]+Blocks/, "");
  const template =
    typeof raw._template === "string"
      ? raw._template
      : fromTypename.charAt(0).toLowerCase() + fromTypename.slice(1);

  return template ? ({ ...raw, _template: template } as CmsBlock) : null;
};
