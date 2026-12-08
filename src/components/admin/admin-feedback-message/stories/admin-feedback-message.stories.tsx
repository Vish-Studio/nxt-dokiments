import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { AdminFeedbackMessage } from "@/components/admin/admin-feedback-message/admin-feedback-message";
import { adminStoryFeedback } from "@/lib/storybook/admin-fixtures";

const meta = {
  title: "Admin/Feedback message",
  component: AdminFeedbackMessage,
  args: { entry: adminStoryFeedback[0] },
  parameters: { nextjs: { appDirectory: true } },
  decorators: [
    (Story) => (
      <div className="max-w-xl p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AdminFeedbackMessage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A problem report, with reply and account links. */
export const Problem: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Problem")).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Open account" }),
    ).toHaveAttribute("href", `/admin/users/${adminStoryFeedback[0].uid}`);
  },
};

/** Ideas and praise. */
export const Feedback: Story = {
  args: { entry: adminStoryFeedback[1] },
};

/** Phone width. */
export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
