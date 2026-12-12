import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { AudienceSplit } from "../audience-split";

const meta = {
  title: "Website/AudienceSplit",
  component: AudienceSplit,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AudienceSplit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: /how it helps students/i }),
    ).toHaveAttribute("href", "/for-students");
    await expect(
      canvas.getByRole("link", { name: /how it helps companies/i }),
    ).toHaveAttribute("href", "/for-companies");
  },
};
