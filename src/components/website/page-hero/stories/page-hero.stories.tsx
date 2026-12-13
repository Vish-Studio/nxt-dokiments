import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";

import { PageHero } from "../page-hero";

const meta = {
  title: "Website/PageHero",
  component: PageHero,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen" },
  args: {
    description: "Everything Dokiments does, in the order you use it.",
    eyebrow: "Features",
    highlight: "one workspace.",
    primaryAction: { href: "/sign-up", label: "Create a free account" },
    secondaryAction: { href: "/marketplace", label: "Browse templates" },
    title: "Every feature, in one workspace.",
  },
} satisfies Meta<typeof PageHero>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    // The hero copy fades in, so wait for it.
    await waitFor(() =>
      expect(
        canvas.getByRole("heading", { level: 1, name: /one workspace/i }),
      ).toBeVisible(),
    );
    await expect(
      canvas.getByRole("link", { name: /create a free account/i }),
    ).toHaveAttribute("href", "/sign-up");
  },
};

export const WithoutSecondaryAction: Story = {
  args: { secondaryAction: undefined },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryByRole("link", { name: /browse templates/i }),
    ).toBeNull();
  },
};
