import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { useAuthStore } from "@/stores/auth-store";

import { Header } from "../header";

const meta = {
  title: "Website/Header",
  component: Header,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof Header>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Six top-level links; Features is a dropdown of every feature. The bar shows from `lg` up. */
export const Default: Story = {
  play: async ({ canvas }) => {
    const nav = canvas.getByRole("navigation", { name: "Website navigation" });
    const topLevel = within(nav)
      .getAllByRole("link")
      .filter((link) => !link.closest("ul"))
      .map((link) => [link.textContent, link.getAttribute("href")]);
    await expect(topLevel).toEqual([
      ["Features", "/features"],
      ["For students", "/for-students"],
      ["For companies", "/for-companies"],
      ["Templates", "/templates"],
      ["Subscription", "/#pricing"],
      ["FAQ", "/#faq"],
    ]);
    // The Features panel is hidden until hover or focus, so find the link by text.
    await expect(
      within(nav).getByText("Client book").closest("a"),
    ).toHaveAttribute("href", "/features#clients");
    await expect(
      canvas.getByRole("link", { name: /dokiments home/i }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: /try for free/i }),
    ).toBeVisible();
  },
};

export const AuthChrome: Story = {
  args: {
    showAuthActions: false,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: /dokiments home/i }),
    ).toBeVisible();
  },
};

export const Authenticated: Story = {
  decorators: [
    (Story) => {
      useAuthStore.setState({
        status: "authenticated",
        user: {
          displayName: "Anthony Alverizko",
          email: "anthony@dokiments.com",
          provider: "password",
          role: "free",
          uid: "story-uid",
        },
      });
      return <Story />;
    },
  ],
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "Dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
  },
};
