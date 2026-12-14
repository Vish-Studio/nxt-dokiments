/**
 * Helpers that lay CMS content over the defaults kept in code. Tina returns
 * `null` for a field nobody filled in, so empty values never replace a default.
 */

/** `T` with every field optional and nullable, as Tina returns it. */
export type Loose<T> = { [K in keyof T]?: T[K] | null };

const isEmpty = (value: unknown) =>
  value === null || value === undefined || value === "";

/** Drops empty values and Tina's bookkeeping keys so they never override a default. */
export const clean = <T extends object>(
  override?: T | null,
): { [K in keyof T]?: NonNullable<T[K]> } =>
  Object.fromEntries(
    Object.entries(override ?? {}).filter(
      ([key, value]) =>
        !isEmpty(value) && key !== "__typename" && key !== "_template",
    ),
  ) as { [K in keyof T]?: NonNullable<T[K]> };

/** `base` with every filled-in field of `override` laid over it. */
export const withContent = <T extends object>(
  base: T,
  override?: Loose<T> | null,
): T => ({ ...base, ...clean(override) });

/**
 * A list whose items keep their colours, icons and pictures from code while the
 * words come from the CMS. The CMS decides how many items there are; an item
 * past the end of the defaults borrows the look of an earlier one.
 */
export const mergeList = <T extends object>(
  base: T[],
  override?: Array<Loose<T> | null> | null,
): T[] => {
  if (!override?.length || base.length === 0) {
    return base;
  }

  return override.map((item, index) => ({
    ...base[index % base.length],
    ...clean(item),
  }));
};

/** A list of plain strings, falling back to the defaults when the CMS has none. */
export const stringList = (
  base: string[],
  override?: Array<string | null> | null,
): string[] => {
  const filled = (override ?? []).filter(
    (item): item is string => !isEmpty(item),
  );

  return filled.length > 0 ? filled : base;
};

interface HeadingDefaults {
  description?: string;
  eyebrow?: string;
  highlight?: string;
  title: string;
}

/** The props a `SectionHeading` takes, from CMS content over its defaults. */
export const headingFrom = (
  content: Loose<HeadingDefaults> | null | undefined,
  defaults: HeadingDefaults,
): HeadingDefaults => ({
  description: content?.description || defaults.description,
  eyebrow: content?.eyebrow || defaults.eyebrow,
  highlight: content?.highlight || defaults.highlight,
  title: content?.title || defaults.title,
});

/** Like `mergeList`, for a layout with a fixed number of slots: the count never changes. */
export const mergeFixed = <T extends object>(
  base: T[],
  override?: Array<Loose<T> | null> | null,
): T[] => base.map((item, index) => ({ ...item, ...clean(override?.[index]) }));
