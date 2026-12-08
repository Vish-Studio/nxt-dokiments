import { DocumentRenderer } from "@/components/commons/document-renderer/document-renderer";
import { documentLogoAlt } from "@/lib/branding/document-logo-alt";
import {
  resolve,
  type TemplateDefinition,
  type ThemeDefinition,
} from "@/lib/template-engine";
import {
  fromLegacyStyle,
  fromLegacyTemplate,
  legacyTypeLabel,
} from "@/lib/template-engine/legacy";
import type { MarketplaceTemplate } from "@/types/template";

import type { TemplateDocumentProps } from "./template-document";

type Converted = { definition: TemplateDefinition; theme: ThemeDefinition };

const cacheLimit = 200;
const cache = new Map<string, Converted>();

/**
 * Converts a template once per distinct template, so a page of thumbnails
 * does not convert the same field list on every render. Keyed on everything
 * the conversion reads; the oldest entry goes once the cache is full.
 */
const convert = (template: MarketplaceTemplate): Converted => {
  const key = JSON.stringify([
    template.id,
    template.name,
    template.style.id,
    template.fields,
  ]);
  const cached = cache.get(key);

  if (cached) return cached;

  const converted: Converted = {
    definition: fromLegacyTemplate(template, {}).definition,
    theme: fromLegacyStyle(template.style),
  };

  if (cache.size >= cacheLimit) {
    cache.delete(cache.keys().next().value!);
  }
  cache.set(key, converted);

  return converted;
};

/**
 * `TemplateDocument` drawn through the templating engine: the old template
 * is converted to a definition, resolved, and drawn by `DocumentRenderer`.
 * Takes exactly `TemplateDocument`'s props, so callers do not change.
 */
export const EngineTemplateDocument = ({
  className,
  density,
  fieldSlots,
  highlightedFields,
  layout,
  logo,
  showPlaceholders,
  template,
  values = {},
}: TemplateDocumentProps) => {
  const { definition, theme } = convert(template);
  const resolved = resolve({
    definition,
    ...(logo
      ? {
          logo: {
            alt: documentLogoAlt(template.documentType, values),
            height: logo.height,
            src: logo.url,
            width: logo.width,
          },
        }
      : {}),
    options: {
      density,
      highlightedFields: highlightedFields ?? new Set(),
      layout,
      showPlaceholders,
    },
    templateName: template.name,
    theme,
    typeName: legacyTypeLabel(template.documentType),
    values,
  });

  return (
    <DocumentRenderer
      className={className}
      resolved={resolved}
      slots={fieldSlots}
    />
  );
};

export default EngineTemplateDocument;
