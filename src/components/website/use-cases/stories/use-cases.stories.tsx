import { Briefcase, Receipt } from "@phosphor-icons/react/dist/ssr";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { UseCases } from "../use-cases";

const meta = {
  title: "Website/Use Cases",
  component: UseCases,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    description: "One saved template per kind of document.",
    eyebrow: "Departments",
    highlight: "sends paperwork.",
    items: [
      {
        accent: "bg-play-teal",
        description: "Quotes and proposals, filled in for you.",
        icon: Receipt,
        tag: "Quotes",
        templateId: "classic-quotation",
        title: "Sales",
      },
      {
        accent: "bg-play-pink",
        description: "NDAs and contracts that stay consistent.",
        icon: Briefcase,
        tag: "Contracts",
        templateId: "classic-nda",
        title: "Legal",
      },
    ],
    title: "Built for every team that sends paperwork.",
  },
} satisfies Meta<typeof UseCases>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: /every team that sends paperwork/i }),
    ).toBeVisible();
    await expect(canvas.getByText("Sales")).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: /browse templates/i }),
    ).toHaveLength(2);
  },
};
