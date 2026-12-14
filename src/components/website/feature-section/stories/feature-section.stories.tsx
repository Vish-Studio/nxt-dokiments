import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { featureDetails } from "../feature-details";
import { FeatureSection } from "../feature-section";

const meta = {
  title: "Website/FeatureSection",
  component: FeatureSection,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen" },
  args: { details: featureDetails.clients, id: "clients" },
} satisfies Meta<typeof FeatureSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: /prefill your clients/i }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: /add your clients/i }),
    ).toBeVisible();
  },
};

export const Reversed: Story = {
  args: { details: featureDetails.documents, id: "documents", reverse: true },
};

export const Mobile: Story = {
  args: { details: featureDetails.mobile, id: "mobile" },
};
