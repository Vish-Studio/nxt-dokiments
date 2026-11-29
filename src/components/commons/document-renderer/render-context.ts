import type { ReactNode } from "react";

import type { ResolveOptions } from "@/lib/template-engine";

import type {
  StandardBaseClasses,
  SidebarBaseClasses,
} from "./bases/theme-base-classes";

/**
 * Content that replaces a field's printed value, by field key, such as the
 * input where a recipient signs. Only `field` blocks accept a slot.
 */
export type DocumentSlots = Partial<Record<string, ReactNode>>;

/** What every block component of the standard frame is drawn with. */
export interface StandardRenderContext {
  classes: StandardBaseClasses;
  options: ResolveOptions;
  slots?: DocumentSlots;
}

/** What every block component of the sidebar frame is drawn with. */
export interface SidebarRenderContext {
  classes: SidebarBaseClasses;
  options: ResolveOptions;
  slots?: DocumentSlots;
}

/**
 * The highlight on a field the author left empty, shown in the editor
 * preview after they try to save. `box-decoration-clone` keeps the
 * highlight on every line of a multi-line placeholder.
 */
export const missingFieldClassName =
  "template-document-missing rounded-sm bg-golden-harvest/70 px-1 not-italic text-nox-noir/70 box-decoration-clone";
