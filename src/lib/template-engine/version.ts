/**
 * The version of the rendering rules a new document is made with.
 *
 * Every document snapshot records the engine version it was created under.
 * When a change to resolution or rendering would alter how an existing
 * snapshot looks, the change branches on the snapshot's version and this
 * number goes up, so documents already finished (possibly signed) keep the
 * exact look they were made with.
 */
export const ENGINE_VERSION = 1;

/**
 * The shape version of a template definition.
 *
 * Stored on every definition as `schemaVersion`. A breaking change to the
 * definition format would add a new literal and a migration; additive,
 * optional members do not change it.
 */
export const DEFINITION_SCHEMA_VERSION = 1;
