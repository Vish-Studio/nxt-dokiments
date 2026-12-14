import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { headerNavItems } from "@/lib/website/navigation";

import { MobileNav } from "../mobile-nav";

const meta = {
  title: "Website/Mobile Nav",
  component: MobileNav,
  tags: ["ai-generated"],
  args: {
    forceVisible: true,
    isOpen: true,
    items: headerNavItems,
  },
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof MobileNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole("link", { name: /dokiments home/i }),
    ).toBeVisible();
    // The features stay folded away until asked for.
    await expect(
      canvas.queryByRole("link", { name: "CV builder" }),
    ).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Features" }));
    await expect(
      canvas.getByRole("link", { name: "CV builder" }),
    ).toHaveAttribute("href", "/features#cvs");
  },
};

export const Authenticated: Story = {
  args: {
    isAuthenticated: true,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "Go to my dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
  },
};
