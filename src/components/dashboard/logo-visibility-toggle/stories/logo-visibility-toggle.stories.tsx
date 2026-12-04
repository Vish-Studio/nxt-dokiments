import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, userEvent } from "storybook/test";

import { LogoVisibilityToggle } from "../logo-visibility-toggle";

const meta = {
  title: "Dashboard/LogoVisibilityToggle",
  component: LogoVisibilityToggle,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[480px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
  args: { checked: true, onChange: () => {} },
} satisfies Meta<typeof LogoVisibilityToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Shown: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("switch", { name: "Show my logo" }),
    ).toBeChecked();
  },
};

export const Hidden: Story = {
  args: { checked: false },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("switch", { name: "Show my logo" }),
    ).not.toBeChecked();
  },
};

export const Interactive: Story = {
  render: function Render(args) {
    const [checked, setChecked] = useState(true);

    return (
      <LogoVisibilityToggle
        {...args}
        checked={checked}
        onChange={setChecked}
      />
    );
  },
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole("switch", { name: "Show my logo" });
    await userEvent.click(toggle);
    await expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    await expect(toggle).toBeChecked();
  },
};
