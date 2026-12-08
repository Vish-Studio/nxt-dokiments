/**
 * The Settings sections a build shows: Branding only while branding is on,
 * Notifications only while push notifications are on. A pure function of the
 * flags, so both flag states are tested (CI builds with every flag off).
 *
 * @example
 * const sections = visibleSettingsSections(allSections, { brandingEnabled, pushNotificationsEnabled });
 */
export const visibleSettingsSections = <TSection extends { id: string }>(
  sections: readonly TSection[],
  flags: { brandingEnabled: boolean; pushNotificationsEnabled: boolean },
): TSection[] =>
  sections.filter(
    (section) =>
      (section.id !== "branding" || flags.brandingEnabled) &&
      (section.id !== "notifications" || flags.pushNotificationsEnabled),
  );
