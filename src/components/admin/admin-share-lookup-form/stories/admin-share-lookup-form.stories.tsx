import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn } from "storybook/test";

import { AdminShareLookupForm } from "@/components/admin/admin-share-lookup-form/admin-share-lookup-form";

const meta = {
  title: "Admin/Share lookup form",
  component: AdminShareLookupForm,
  args: { onSubmit: fn() },
  decorators: [
    (Story) => (
      <div className="max-w-md p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AdminShareLookupForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Both fields are required, and a link or email is refused as a share ID. */
export const Empty: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Share ID"), "jo@harbour.test");
    await userEvent.click(
      canvas.getByRole("button", { name: "Look up share" }),
    );
    await expect(
      await canvas.findByText(
        "Paste the share ID exactly as the owner sent it.",
      ),
    ).toBeVisible();
    await expect(
      canvas.getByText("Say which support request this is for."),
    ).toBeVisible();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

/** Valid values are trimmed before they reach the caller. */
export const Submits: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.type(canvas.getByLabelText("Share ID"), " sh_41Rk9PzQ ");
    await userEvent.type(
      canvas.getByLabelText("Support request"),
      "Feedback from the owner, 28/11",
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Look up share" }),
    );
    await expect(args.onSubmit).toHaveBeenCalledWith({
      reason: "Feedback from the owner, 28/11",
      shareId: "sh_41Rk9PzQ",
    });
  },
};

/** On the lookup page the ID is known, so only the reason is asked for. */
export const FixedShareId: Story = {
  args: { fixedShareId: "sh_41Rk9PzQ", submitLabel: "Show status" },
};

/** Phone width. */
export const Phone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
