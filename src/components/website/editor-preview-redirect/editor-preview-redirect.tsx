"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { editorPreviewPath, isEditorPath } from "@/lib/cms/editor-preview";

/** The editor's path when this page is framed by it, otherwise `""`. */
const parentPathname = () => {
  try {
    return window.parent === window ? "" : window.parent.location.pathname;
  } catch {
    // Framed by another origin, which is never the editor.
    return "";
  }
};

/**
 * Swaps a marketing page for its Tina-connected preview when it is shown in
 * the `/cms` editor's frame, so the fields appear, including after the editor
 * follows a link inside the preview. Renders nothing, and does nothing for
 * ordinary visitors.
 */
export const EditorPreviewRedirect = () => {
  const pathname = usePathname();

  useEffect(() => {
    const preview = editorPreviewPath(pathname);

    if (preview && isEditorPath(parentPathname())) {
      window.location.replace(preview);
    }
  }, [pathname]);

  return null;
};
