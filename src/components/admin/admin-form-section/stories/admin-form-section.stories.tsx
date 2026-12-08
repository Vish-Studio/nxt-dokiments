import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { AdminFormSection } from "@/components/admin/admin-form-section/admin-form-section";
import { Input } from "@/components/commons/input/input";

const meta = {
  title: "Admin/Form section",
  component: AdminFormSection,
  args: {
    children: (
      <Input
        id="story-name"
        label="Name"
        placeholder="Year-end invoicing"
      />
    ),
    number: 1,
    title: "Campaign",
  },
  decorators: [
    (Story) => (
      <div className="max-w-xl p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AdminFormSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: /Campaign/ })).toBeVisible();
  },
};

/** Phone width. */
export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
