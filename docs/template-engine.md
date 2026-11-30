# Templating engine

Templates as data. A template is a **definition** (typed fields with roles, a
page layout made of blocks, a form, sample values) drawn in a **theme** (one
of four base looks, plus optional overrides). The engine turns a definition
and a document's values into a **resolved document**, and the renderer draws
that.

Today the engine sits behind `TemplateDocument`: with
`NEXT_PUBLIC_TEMPLATE_ENGINE_RENDERER=true`, every document, preview,
thumbnail, shared copy and PDF export renders through it, with markup
identical to the old renderer. The catalog itself still comes from
`src/lib/market-place/` and is converted on the fly.

## How a document is drawn

```
old template or snapshot
  -> fromLegacyTemplate / fromLegacyStyle   (src/lib/template-engine/legacy/)
  -> definition + theme
  -> resolve(definition, theme, values, options)   (src/lib/template-engine/resolve.ts)
  -> ResolvedDocument
  -> <DocumentRenderer resolved={...} />   (src/components/commons/document-renderer/)
```

- **`resolve()` makes every value decision**: placeholders in the editor
  preview, the "not filled in" highlight, which party lines are hidden, how
  line items are parsed, which CV lists are shown, fallbacks. It never
  computes totals; it shows stored values.
- **The renderer only draws.** It holds no state or hooks, uses server-safe
  icons, and so also renders as a server component. The one client piece
  inside it is `DocumentLogo`, which owns the failed-to-load state of a logo.
- **Old documents are never rewritten.** Their stored `templateSnapshot` is
  converted each time they are read (`fromTemplateSnapshot`).

## Module layout

| Path | Contents |
| --- | --- |
| `src/lib/template-engine/schema/` | zod schemas: fields, blocks and layout, definition, theme, branding, document type, snapshot, values; the `ResolvedDocument` types |
| `src/lib/template-engine/roles.ts` | The closed role vocabulary and which field types each role allows |
| `src/lib/template-engine/fields.ts` | Reading stored values in any shape (typed rows, the old prefixed JSON strings, plain text) |
| `src/lib/template-engine/capabilities.ts` | What a definition can do, derived from its roles (client prefill, signing, billing, CV) |
| `src/lib/template-engine/validate.ts` | `validateDefinition`: the cross-references the schemas cannot express |
| `src/lib/template-engine/resolve.ts` | `resolve()` |
| `src/lib/template-engine/legacy/` | Converters from the old catalog and snapshots, and `original-catalog.ts`, a frozen copy of the old catalog data they need |
| `src/components/commons/document-renderer/` | `DocumentRenderer`, the standard and sidebar frames, one component per block, and the four bases' class strings |
| `src/components/commons/template-document/engine-template-document.tsx` | The adapter `TemplateDocument` uses when the flag is on |
| `schemas/` | Generated JSON Schema files (see below) |

## The import boundary

The core (`src/lib/template-engine/`) is pure TypeScript shared by the
browser, the server and the scripts. ESLint enforces that it imports only
`zod` and its own files, by **relative path** (the scripts are compiled with
`tsc`, which does not rewrite `@/` paths). Core test files may import app
modules, to compare against the originals. The renderer may not import
stores, hooks, `@/lib/firebase` or `@/lib/api`.

## Themes and bases

A theme's `base` (classic, modern, brutalist, minimalist) selects a fixed set
of class strings in `bases/theme-base-classes.ts`, copied verbatim from the
old `styleConfig` and `cvStyleConfig`. Classes are never built from theme
values at runtime, because Tailwind only generates classes it finds in
source. `getThemeInsetClassName` gives the body's horizontal padding, for
the PDF footer.

## Parity

`document-renderer.parity.test.ts` renders every catalog template (60) in 12
variants (sample values, empty, editor preview, highlights, compact, print,
a signing slot, structured line items and lists, and a logo: wide, tall,
compact and print), plus old snapshots,
through both the old `LegacyTemplateDocument` and the engine, with
`renderToStaticMarkup`. The HTML must be identical after sorting the tokens
inside each `class` attribute. A failure prints the first differing offset
with context on both sides.

Copy class strings exactly, quirks included: `cn` (`src/lib/utils.ts`) only
joins classes, so clashing classes stay side by side as they did before.

## Logos

A document's logo reaches the engine as `ResolveInput.logo` (`{ alt, height,
src, width }`), with its alternative text already worked out by the app
(`documentLogoAlt`), because the core never reads sender names. A header
shows it only when all three hold: the input has a logo, the header block
opts in with `logo: { align }`, and the theme's `brandable` includes
`"logo"`. The resolved header then carries `logo` with its `align`; otherwise
it has no `logo` key, so output without a logo is unchanged.

- `HeaderBlock.logo.align` is `end` (far right) or `start`.
- `ProfileHeaderBlock.logo.align` is `end` only: the CV logo sits at the far
  right, beside the avatar placeholder, never in its place.
- Converted headers (`fromLegacyTemplate`) opt in with `align: "end"`.

How documents keep their logo, and how it is drawn, is in `docs/branding.md`.

## The flag

`NEXT_PUBLIC_TEMPLATE_ENGINE_RENDERER` (in `src/lib/template-engine-flag.ts`)
is off unless exactly `"true"` and is inlined at build time, so changing it
needs a rebuild and redeploy. Once the engine creates documents in an
environment, the flag must stay on there.

## JSON Schema

```bash
npm run engine:json-schema
```

It writes `schemas/template-definition.schema.json`, `theme.schema.json`,
`branding.schema.json` and `snapshot.schema.json` from the zod schemas. CI
regenerates them and fails when the committed files differ. Keep the zod
schemas free of `.transform` and `.refine`, or the conversion fails.
