import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { logoFixtures } from "@/lib/storybook/logo-fixtures";

import { LogoPreviewStrip } from "../logo-preview-strip";

const meta = {
  title: "Dashboard/LogoPreviewStrip",
  component: LogoPreviewStrip,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[340px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
  args: { logo: logoFixtures.wide, tone: "light" },
} satisfies Meta<typeof LogoPreviewStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Light: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Light header")).toBeVisible();
    await expect(canvas.getByRole("img", { name: "Your logo" })).toBeVisible();
  },
};

/** Shown as uploaded on the black band, with no backing. */
export const Dark: Story = { args: { tone: "dark" } };

export const SquareLogo: Story = { args: { logo: logoFixtures.square } };

export const TallLogo: Story = {
  args: { logo: logoFixtures.tall, tone: "dark" },
};

export const OnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
