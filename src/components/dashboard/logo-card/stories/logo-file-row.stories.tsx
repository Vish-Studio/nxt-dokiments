import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";

import { LogoFileRow } from "../logo-file-row";

const meta = {
  title: "Dashboard/LogoFileRow",
  component: LogoFileRow,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[560px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
  args: {
    facts: "770 × 300 px · 20 KB · added 29/11/26",
    fileName: "kestrel-studio.png",
    onRemove: fn(),
    onReplace: fn(),
  },
} satisfies Meta<typeof LogoFileRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Replace logo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }));
    await expect(args.onReplace).toHaveBeenCalledOnce();
    await expect(args.onRemove).toHaveBeenCalledOnce();
  },
};

export const Replacing: Story = {
  args: {
    fileName: "kestrel-studio-2026.png",
    isReplacing: true,
    progress: 60,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Uploading… 60%" }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(
      canvas.getByRole("button", { name: "Remove" }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(canvas.getByText("Uploading new logo… 60%")).toBeVisible();
  },
};

export const OnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
