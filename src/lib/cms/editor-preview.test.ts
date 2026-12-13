import { describe, expect, it } from "vitest";

import { editorPreviewPath, isEditorPath } from "./editor-preview";

describe("editorPreviewPath", () => {
  it.each([
    ["/", "/cms-preview/home"],
    ["/features", "/cms-preview/features"],
    ["/templates", "/cms-preview/templates"],
    ["/for-students", "/cms-preview/for-students"],
    ["/for-companies", "/cms-preview/for-companies"],
    ["/privacy", "/cms-preview/legal/privacy"],
    ["/terms", "/cms-preview/legal/terms"],
    ["/cookies", "/cms-preview/legal/cookies"],
  ])("maps %s to %s", (pathname, preview) => {
    expect(editorPreviewPath(pathname)).toBe(preview);
  });

  it.each([
    "/dashboard",
    "/sign-in",
    "/invoice-maker-mauritius",
    "/cms-preview/home",
    "/constructor",
  ])("leaves %s alone", (pathname) => {
    expect(editorPreviewPath(pathname)).toBeNull();
  });
});

describe("isEditorPath", () => {
  it("matches the editor only", () => {
    expect(isEditorPath("/cms")).toBe(true);
    expect(isEditorPath("/cms/index.html")).toBe(true);
    expect(isEditorPath("/cms-preview/home")).toBe(false);
    expect(isEditorPath("/")).toBe(false);
  });
});
