import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent } from "storybook/test";

import { LogoAlert } from "../logo-alert";

const meta = {
  title: "Dashboard/LogoAlert",
  component: LogoAlert,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[560px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
  args: { alert: { kind: "refusal", refusal: { reason: "svg" } } },
} satisfies Meta<typeof LogoAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Svg: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "This file is an SVG, which can't be used.",
    );
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const OtherType: Story = {
  args: {
    alert: { kind: "refusal", refusal: { label: "GIF", reason: "type" } },
  },
};

export const TooLarge: Story = {
  args: {
    alert: {
      kind: "refusal",
      refusal: { reason: "tooLarge", size: 2_516_582 },
    },
  },
};

export const TooManyPixels: Story = {
  args: {
    alert: {
      kind: "refusal",
      refusal: { height: 1200, reason: "tooManyPixels", width: 3200 },
    },
  },
};

export const Unreadable: Story = {
  args: { alert: { kind: "refusal", refusal: { reason: "unreadable" } } },
};

export const UploadFailed: Story = {
  args: { alert: { kind: "uploadFailed" }, onRetry: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

export const RemoveFailed: Story = {
  args: { alert: { kind: "removeFailed" }, onRetry: fn() },
};

export const RateLimited: Story = { args: { alert: { kind: "rateLimited" } } };

export const OnPhone: Story = {
  args: { alert: { kind: "uploadFailed" }, onRetry: fn() },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
