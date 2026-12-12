import { FilePdf, Tag } from "@phosphor-icons/react/dist/ssr";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { AudienceBenefits } from "../audience-benefits";

const meta = {
  title: "Website/AudienceBenefits",
  component: AudienceBenefits,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen" },
  args: {
    benefits: [
      {
        accent: "bg-golden-harvest",
        description: "Create an account for free.",
        icon: Tag,
        title: "Free to start",
      },
      {
        accent: "bg-play-teal",
        description: "Download a clean PDF.",
        icon: FilePdf,
        title: "Export as a PDF",
      },
    ],
    description: "Everything you need, in one account.",
    eyebrow: "What you get",
    highlight: "students.",
    title: "Made for students.",
  },
} satisfies Meta<typeof AudienceBenefits>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: /made for students/i }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("heading", { name: "Free to start" }),
    ).toBeVisible();
  },
};
