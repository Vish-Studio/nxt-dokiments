import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { AdminPrivacyNotice } from "@/components/admin/admin-privacy-notice/admin-privacy-notice";

const meta = {
  title: "Admin/Privacy notice",
  component: AdminPrivacyNotice,
  args: {
    children:
      "Dokiments holds shared documents and recipient details for the account owner, so this page counts them and never lists them.",
    title: "Overview only.",
  },
  decorators: [
    (Story) => (
      <div className="max-w-3xl p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AdminPrivacyNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("note")).toHaveTextContent("Overview only.");
  },
};

/** Phone width: the text wraps beside the icon. */
export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
