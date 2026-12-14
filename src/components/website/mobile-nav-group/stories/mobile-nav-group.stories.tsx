import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";

import { headerNavItems } from "@/lib/website/navigation";

import { MobileNavGroup } from "../mobile-nav-group";

const features = headerNavItems[0];

const meta = {
  title: "Website/Mobile Nav Group",
  component: MobileNavGroup,
  args: {
    isDrawerOpen: true,
    item: features,
    onNavigate: fn(),
    position: 1,
  },
  decorators: [
    (Story) => (
      <div className="max-w-sm bg-nox-noir p-5">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MobileNavGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Collapsed: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Features" }),
    ).toHaveAttribute("aria-expanded", "false");
    await expect(canvas.queryByRole("link")).not.toBeInTheDocument();
  },
};

export const Expanded: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Features" }));
    await expect(
      canvas.getByRole("link", { name: "All features" }),
    ).toHaveAttribute("href", "/features");
    const cvs = canvas.getByRole("link", { name: "CV builder" });
    await expect(cvs).toHaveAttribute("href", "/features#cvs");
    await expect(cvs.textContent).toMatch(/^\d{2}CV builder$/);
  },
};
