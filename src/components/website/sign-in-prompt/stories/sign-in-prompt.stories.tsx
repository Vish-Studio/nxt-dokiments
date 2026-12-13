import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { SignInPrompt } from "../sign-in-prompt";

const meta = {
  title: "Website/Sign In Prompt",
  component: SignInPrompt,
  args: { placement: "story" },
  parameters: { layout: "centered" },
} satisfies Meta<typeof SignInPrompt>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  },
};

export const OnDarkSurface: Story = {
  args: { tone: "dark" },
  decorators: [
    (Story) => (
      <div className="bg-nox-noir p-6">
        <Story />
      </div>
    ),
  ],
  play: Default.play,
};
