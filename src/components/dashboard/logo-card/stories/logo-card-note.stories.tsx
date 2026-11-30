import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LogoCardNote } from "../logo-card-note";

const meta = {
  title: "Dashboard/LogoCardNote",
  component: LogoCardNote,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[560px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LogoCardNote>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText(/Only documents you create from now on get your logo/),
    ).toBeVisible();
  },
};

export const OnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
