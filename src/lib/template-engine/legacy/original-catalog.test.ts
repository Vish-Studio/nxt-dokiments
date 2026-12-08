// This test compares the frozen copy with the modules it came from, so it
// imports app code; that is allowed in core test files only.
import { describe, expect, it } from "vitest";

import { optionalDocumentFieldKeys } from "@/lib/documents/empty-fields";
import { cvListConfigs } from "@/lib/market-place/cv-lists";
import {
  documentTypeLabels,
  featuredDocumentTypes,
} from "@/lib/market-place/document-labels";
import { documentBlueprints } from "@/lib/market-place/documents";
import { templateStyles } from "@/lib/market-place/styles";

import {
  originalBlueprints,
  originalCvLists,
  originalFeaturedTypes,
  originalOptionalFieldKeys,
  originalStyles,
  originalTypeLabels,
} from "./original-catalog";

describe("original-catalog", () => {
  it("matches the modules it was copied from", () => {
    expect(originalTypeLabels).toEqual(documentTypeLabels);
    expect(originalFeaturedTypes).toEqual(featuredDocumentTypes);
    expect(originalCvLists).toEqual(cvListConfigs);
    expect(originalStyles).toEqual(templateStyles);
    expect(new Set(originalOptionalFieldKeys)).toEqual(
      optionalDocumentFieldKeys,
    );
    expect(originalBlueprints).toEqual(
      Object.fromEntries(
        Object.entries(documentBlueprints).map(([type, blueprint]) => [
          type,
          { description: blueprint.description, name: blueprint.name },
        ]),
      ),
    );
  });
});
