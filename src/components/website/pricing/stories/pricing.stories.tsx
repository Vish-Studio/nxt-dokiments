import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { Pricing } from "../pricing";

const meta = {
  title: "Website/Pricing",
  component: Pricing,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof Pricing>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: /start free/i }),
    ).toBeVisible();
    await expect(canvas.getByText("Free")).toBeVisible();
    await expect(canvas.getByText("Silver")).toBeVisible();
    await expect(canvas.getByText("Gold")).toBeVisible();
    await expect(canvas.getByText("Custom")).toBeVisible();
    await expect(canvas.getByText("Most Popular")).toBeVisible();
    await expect(canvas.getByText("$15.99")).toBeVisible();
    await expect(canvas.getByText("$52.99")).toBeVisible();
    await expect(canvas.getByText("Starting from")).toBeVisible();
    await expect(canvas.getByText("MRA e-invoicing")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Contact us" }),
    ).toBeVisible();
  },
};
