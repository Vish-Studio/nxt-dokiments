import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { LogoCardSkeleton } from "../logo-card-skeleton";

const meta = {
  title: "Dashboard/LogoCardSkeleton",
  component: LogoCardSkeleton,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[560px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LogoCardSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("status", { name: "Loading your logo…" }),
    ).toBeInTheDocument();
  },
};

export const OnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
