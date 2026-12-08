import type { ThemeBase } from "./theme";

/**
 * How a document is being shown. Renderers never decide these themselves.
 */
export type ResolveOptions = {
  /** `compact` for previews and thumbnails; `default` everywhere else. */
  density: "compact" | "default";
  /** Field keys to mark as not filled in. Only used with `showPlaceholders`. */
  highlightedFields: ReadonlySet<string>;
  /**
   * - `responsive`: on screen; grids collapse to one column on phones.
   * - `print`: the PDF export; grids always keep two columns.
   */
  layout: "print" | "responsive";
  /**
   * Editor preview only: show each empty field's placeholder so the author
   * sees what is still needed. Saved, shared and exported renders leave
   * empty fields blank.
   */
  showPlaceholders: boolean;
};

/** A field's label and what to print for it. */
export type ResolvedField = {
  /** Whether the stored value is blank (whatever `text` shows). */
  isEmpty: boolean;
  /** Draw the "not filled in" mark around `text`. */
  isHighlighted: boolean;
  key: string;
  label: string;
  /** The value; or, when empty, the placeholder or "—" in the editor preview, else "". */
  text: string;
};

/** One line of a party column. */
export type ResolvedPartyRow = ResolvedField & {
  /** The column's first listed field, drawn bold. */
  isFirst: boolean;
};

/** A party column: its label and the lines to print. */
export type ResolvedPartyColumn = { label: string; rows: ResolvedPartyRow[] };

/** One row of a line items table, ready to print. */
export type ResolvedLineItem = {
  /** `quantity x price` to 2 decimals, or "—" when either is blank or not a number. */
  amount: string;
  description: string;
  price: string;
  quantity: string;
};

/** One entry of a timeline (a job, a qualification, a certificate). */
export type ResolvedTimelineEntry = {
  description?: string;
  period?: string;
  subtitle?: string;
  title: string;
};

/** A name and a 0 to 100 level, for bars and chips. */
export type ResolvedLevelItem = { level: number; name: string };

/** A block, resolved: everything its component needs, already decided. */
export type ResolvedBlock =
  | { columns: ResolvedPartyColumn[]; id: string; kind: "parties" }
  | { fields: ResolvedField[]; id: string; kind: "fieldGrid" }
  | {
      field: ResolvedField;
      heading: { hidden: boolean; text: string };
      id: string;
      kind: "field";
      /** `signature` for a filled sender signature, which uses the signature font. */
      style: "body" | "signature";
    }
  | { heading?: string; id: string; kind: "text"; text: string }
  | {
      /** Table rows when the value is line items, else the value's lines. */
      content: { rows: ResolvedLineItem[] } | { lines: string[] };
      heading: string;
      id: string;
      isHighlighted: boolean;
      kind: "lineItems";
    }
  | { id: string; kind: "totals"; rows: ResolvedField[] }
  | {
      heading: string;
      id: string;
      isEmpty: boolean;
      kind: "about";
      text: string;
    }
  | {
      emptyText?: string;
      entries: ResolvedTimelineEntry[];
      heading: string;
      id: string;
      kind: "timeline";
    }
  | { heading: string; id: string; items: ResolvedLevelItem[]; kind: "meters" }
  | {
      display: "bars" | "chips";
      heading: string;
      id: string;
      items: ResolvedLevelItem[];
      kind: "skills";
    }
  | {
      columns: ResolvedBlock[][];
      id: string;
      kind: "columns";
      ratio: "1:1" | "1:2" | "2:1";
    }
  | { id: string; kind: "divider" }
  | { id: string; kind: "pageBreak" }
  | { id: string; kind: "spacer"; size: "lg" | "md" | "sm" };

/** A document's logo, ready to draw. */
export type ResolvedLogo = {
  /** The header side it sits on: `end` is the far right, `start` the left. */
  align: "end" | "start";
  /** Who the logo says sent the document, for screen readers. */
  alt: string;
  /** Pixels. */
  height: number;
  /** A same-origin `/logos/...` URL, or an inline image while a PDF is captured. */
  src: string;
  /** Pixels. */
  width: number;
};

/** The standard frame's header. */
export type ResolvedHeader = {
  eyebrow: string;
  kind: "header";
  /** The document's logo, when it has one and the header shows logos. */
  logo?: ResolvedLogo;
  title: string;
};

/** A contact line of the profile header. */
export type ResolvedContact = {
  kind: "email" | "location" | "phone" | "website";
  text: string;
};

/** The sidebar frame's header. */
export type ResolvedProfileHeader = {
  /** Filled contacts only, in their listed order. */
  contacts: ResolvedContact[];
  jobTitle: { isEmpty: boolean; text: string };
  kind: "profileHeader";
  /** The document's logo, when it has one and the header shows logos. */
  logo?: ResolvedLogo;
  name: { isEmpty: boolean; text: string };
};

/**
 * A document ready to render: the output of `resolve()`.
 *
 * Both renderers (HTML now, PDF later) read only this. All value logic
 * (placeholders, highlights, hidden rows, parsing) happens in `resolve()`,
 * so the two can never disagree about what a document says.
 */
export type ResolvedDocument =
  | {
      base: ThemeBase;
      body: ResolvedBlock[];
      frame: "standard";
      header: ResolvedHeader;
      options: ResolveOptions;
    }
  | {
      aside: ResolvedBlock[];
      base: ThemeBase;
      frame: "sidebar";
      header: ResolvedProfileHeader;
      main: ResolvedBlock[];
      options: ResolveOptions;
    };
