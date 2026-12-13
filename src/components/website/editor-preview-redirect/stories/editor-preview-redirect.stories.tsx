import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { EditorPreviewRedirect } from "../editor-preview-redirect";

const meta = {
  title: "Website/Editor Preview Redirect",
  component: EditorPreviewRedirect,
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: "/features" } },
  },
} satisfies Meta<typeof EditorPreviewRedirect>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Outside the editor's frame it draws nothing and leaves the page where it is. */
export const OutsideTheEditor: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.textContent).toBe("");
  },
};
