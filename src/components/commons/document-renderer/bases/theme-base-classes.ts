import type { ThemeBase } from "@/lib/template-engine";

/**
 * The class strings one theme base uses in the standard frame.
 *
 * Copied verbatim from the renderer the engine replaced, quirks included,
 * because documents must look exactly as they did. Never build these from
 * theme values at runtime: Tailwind only generates classes it finds in
 * source files.
 */
export interface StandardBaseClasses {
  body: string;
  eyebrow: string;
  header: string;
  label: string;
  /**
   * The base's own frame on the sheet (brutalist's black rule). Never
   * rounding, a hairline border or a shadow: the page is square paper, and
   * screens add the shadow with `DocumentPaper` / `TemplateThumbnail`.
   */
  paper: string;
  sectionTitle: string;
  title: string;
}

/** The class strings one theme base uses in the sidebar frame (the CV). */
export interface SidebarBaseClasses {
  avatar: string;
  barFill: string;
  barTrack: string;
  body: string;
  chip: string;
  contact: string;
  header: string;
  jobTitle: string;
  name: string;
  /** As {@link StandardBaseClasses.paper}. */
  paper: string;
  period: string;
  sectionTitle: string;
}

/** Everything one theme base contributes to rendering. */
export interface ThemeBaseClasses {
  /**
   * The body's horizontal padding, so attached chrome (the PDF footer)
   * lines up with the content.
   */
  inset: string;
  sidebar: SidebarBaseClasses;
  standard: StandardBaseClasses;
}

/** The four bases: the looks of the original four styles. */
export const themeBaseClasses: Record<ThemeBase, ThemeBaseClasses> = {
  brutalist: {
    inset: "px-6",
    sidebar: {
      avatar: "border-2 border-nox-noir bg-white text-nox-noir/40",
      barFill: "bg-nox-noir",
      barTrack: "h-3 border-2 border-nox-noir bg-white",
      body: "p-6",
      chip: "rounded-md border-2 border-nox-noir px-2 py-1 font-semibold",
      contact: "font-medium text-nox-noir",
      header: "border-b-2 border-nox-noir bg-play-pink px-6 py-6",
      jobTitle:
        "font-title text-sm font-black uppercase tracking-widest text-nox-noir",
      name: "font-title text-3xl font-black text-nox-noir",
      paper: "border-2 border-nox-noir",
      period:
        "font-title text-[11px] font-black uppercase tracking-wide text-nox-noir/60",
      sectionTitle:
        "border-b-2 border-nox-noir pb-1 font-title text-sm font-black uppercase text-nox-noir",
    },
    standard: {
      body: "p-6",
      eyebrow:
        "font-title text-xs font-black uppercase tracking-widest text-nox-noir",
      header: "border-b-2 border-nox-noir bg-play-pink px-6 py-6",
      label:
        "font-title text-[11px] font-black uppercase tracking-wide text-nox-noir",
      paper: "border-2 border-nox-noir",
      sectionTitle: "font-title text-sm font-black uppercase text-nox-noir",
      title: "mt-1 font-title text-2xl font-black text-nox-noir",
    },
  },
  classic: {
    inset: "px-8",
    sidebar: {
      avatar: "bg-base-200 text-nox-noir/30",
      barFill: "bg-nox-noir",
      barTrack: "h-1.5 bg-nox-noir/10",
      body: "px-8 pb-8 pt-6",
      chip: "rounded-field border border-steel-mist px-2 py-1",
      contact: "text-nox-noir/70",
      header: "border-b-2 border-nox-noir px-8 pb-6 pt-8",
      jobTitle: "font-title text-base font-semibold text-nox-noir/60",
      name: "font-title text-3xl font-bold text-nox-noir",
      paper: "",
      period:
        "font-title text-xs font-semibold uppercase tracking-wide text-nox-noir/45",
      sectionTitle:
        "border-b border-steel-mist pb-1 font-title text-sm font-bold uppercase tracking-wide text-nox-noir",
    },
    standard: {
      body: "p-8 pt-6",
      eyebrow:
        "font-title text-xs font-bold uppercase tracking-widest text-nox-noir",
      header: "border-b-2 border-nox-noir px-8 pb-4 pt-8",
      label:
        "font-title text-xs font-semibold uppercase tracking-wide text-nox-noir/45",
      paper: "",
      sectionTitle: "font-title text-sm font-bold text-nox-noir",
      title: "mt-1 font-title text-2xl font-bold text-nox-noir",
    },
  },
  minimalist: {
    inset: "px-10",
    sidebar: {
      avatar: "bg-base-200 text-nox-noir/25",
      barFill: "bg-nox-noir",
      barTrack: "h-0.5 bg-nox-noir/10",
      body: "px-10 pb-10 pt-6",
      chip: "rounded-field bg-base-200 px-2 py-1",
      contact: "text-nox-noir/60",
      header: "px-10 pb-6 pt-10",
      jobTitle:
        "font-title text-[11px] font-semibold uppercase tracking-[0.3em] text-nox-noir/40",
      name: "font-title text-4xl font-bold text-nox-noir",
      paper: "",
      period:
        "font-title text-[11px] font-medium uppercase tracking-wider text-nox-noir/40",
      sectionTitle:
        "font-title text-[11px] font-semibold uppercase tracking-[0.3em] text-nox-noir/40",
    },
    standard: {
      body: "px-10 pb-10 pt-4",
      eyebrow:
        "font-title text-[11px] font-semibold uppercase tracking-[0.3em] text-nox-noir/40",
      header: "px-10 pb-6 pt-10",
      label:
        "font-title text-[11px] font-medium uppercase tracking-wider text-nox-noir/40",
      paper: "",
      sectionTitle: "font-title text-sm font-semibold text-nox-noir",
      title: "mt-2 font-title text-3xl font-bold text-nox-noir",
    },
  },
  modern: {
    inset: "px-6",
    sidebar: {
      avatar: "bg-white/10 text-white/50",
      barFill: "bg-golden-harvest",
      barTrack: "h-1.5 bg-nox-noir/10",
      body: "p-6",
      chip: "rounded-field bg-nox-noir px-2 py-1 text-white",
      contact: "text-white/80",
      header: "bg-nox-noir px-6 py-6 text-white",
      jobTitle:
        "font-title text-sm font-bold uppercase tracking-widest text-golden-harvest",
      name: "font-title text-3xl font-bold text-white",
      paper: "overflow-hidden",
      period:
        "font-title text-xs font-semibold uppercase tracking-wide text-nox-noir/45",
      sectionTitle:
        "border-b-2 border-golden-harvest pb-1 font-title text-sm font-bold uppercase tracking-wide text-nox-noir",
    },
    standard: {
      body: "p-6",
      eyebrow:
        "font-title text-xs font-bold uppercase tracking-widest text-golden-harvest",
      header: "bg-nox-noir px-6 py-6 text-white",
      label:
        "font-title text-xs font-semibold uppercase tracking-wide text-nox-noir/45",
      paper: "overflow-hidden",
      sectionTitle: "font-title text-sm font-bold text-nox-noir",
      title: "mt-1 font-title text-2xl font-bold text-white",
    },
  },
};

/**
 * The horizontal inset of a theme's body, for chrome that must line up
 * with the content (the PDF footer).
 *
 * @example
 * getThemeInsetClassName({ base: "classic" }); // "px-8"
 */
export const getThemeInsetClassName = (theme: { base: ThemeBase }) =>
  themeBaseClasses[theme.base].inset;
