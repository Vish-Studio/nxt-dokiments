import type { EngineSnapshot } from "../schema/snapshot";
import { ENGINE_VERSION } from "../version";
import { fromLegacyStyle, type LegacyStyle } from "./from-legacy-style";
import {
  fromLegacyTemplate,
  type LegacyTemplate,
} from "./from-legacy-template";

/** A document's snapshot as it was stored before the engine. */
export type LegacyTemplateSnapshot = LegacyTemplate & { style: LegacyStyle };

/**
 * Builds the engine snapshot an old document renders from.
 *
 * Old documents are never rewritten; this runs each time one is read. The
 * result has `version: 0` (made before published versions existed) and the
 * first engine version, whose rules reproduce the old renderer.
 *
 * @param snapshot - The document's stored `templateSnapshot`.
 * @param templateId - The document's stored `templateId`, kept as the
 * catalog ID so "recreate from this template" still finds it.
 */
export const fromTemplateSnapshot = (
  snapshot: LegacyTemplateSnapshot,
  templateId: string,
): EngineSnapshot => {
  const { definition, type } = fromLegacyTemplate(snapshot, {});

  return {
    catalogId: templateId,
    definition,
    definitionId: snapshot.documentType,
    description: snapshot.description,
    engineVersion: ENGINE_VERSION,
    name: snapshot.name,
    theme: fromLegacyStyle(snapshot.style),
    type: { category: type.category, id: type.id, name: type.name },
    version: 0,
  };
};
