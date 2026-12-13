import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { HeaderNavLink } from "../header-nav-link";

const meta = {
  title: "Website/HeaderNavLink",
  component: HeaderNavLink,
  tags: ["ai-generated"],
  decorators: [
    (Story) => (
      <div className="min-h-80 bg-nox-noir p-10">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HeaderNavLink>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  args: { item: { href: "/for-students", label: "For students" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "For students" }),
    ).toHaveAttribute("href", "/for-students");
  },
};

export const WithDropdown: Story = {
  args: {
    item: {
      children: [
        {
          description: "Templates, documents and plan on one home screen.",
          href: "/features#dashboard",
          label: "Dashboard",
        },
        {
          description: "Save client details once and prefill every document.",
          href: "/features#clients",
          label: "Client book",
        },
      ],
      href: "/features",
      label: "Features",
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("link", { name: "Features" }),
    ).toHaveAttribute("href", "/features");
    // The panel is hidden until hover or focus, and a hidden link has no
    // accessible name, so find it by its text.
    await expect(canvas.getByText("Client book").closest("a")).toHaveAttribute(
      "href",
      "/features#clients",
    );
  },
};
