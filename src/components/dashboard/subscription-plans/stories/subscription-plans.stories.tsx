import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { defaultPricingPlans } from "@/lib/subscription/plans";
import { useAuthStore } from "@/stores/auth-store";

import { SubscriptionPlans } from "../subscription-plans";

const meta = {
  title: "Dashboard/Subscription Plans",
  component: SubscriptionPlans,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => {
      useAuthStore.setState({
        status: "authenticated",
        user: {
          displayName: "Anthony Alverizko",
          email: "anthony@dokiments.com",
          provider: "password",
          role: "silver",
          uid: "story-uid",
        },
      });
      return (
        <div className="min-h-screen bg-app-panel p-6">
          <Story />
        </div>
      );
    },
  ],
} satisfies Meta<typeof SubscriptionPlans>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: /plans/i })).toBeVisible();
    // Current role (silver) shows a disabled "Current plan" button.
    await expect(
      canvas.getByRole("button", { name: /current plan/i }),
    ).toBeDisabled();
    await expect(
      canvas.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Plans", "Free", "Silver", "Gold", "Custom"]);
    await expect(
      canvas.getByRole("button", { name: "Contact us" }),
    ).toBeEnabled();
    // Silver is both the current plan and the most popular: both tags show.
    await expect(canvas.getByText("Most Popular")).toBeVisible();
  },
};

/** Shows only the plans it is given, as saved in the admin portal. */
export const SavedPlans: Story = {
  args: {
    plans: [
      defaultPricingPlans[0],
      { ...defaultPricingPlans[1], price: "$19.99" },
      defaultPricingPlans[2],
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("$19.99")).toBeVisible();
    await expect(canvas.queryByText("Custom")).not.toBeInTheDocument();
  },
};
