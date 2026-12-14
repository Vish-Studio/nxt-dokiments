import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { defaultPricingPlans } from "@/lib/subscription/plans";

import { PlanCardList } from "../plan-card-list";

const meta = {
  title: "Commons/Plan Card List",
  component: PlanCardList,
  args: {
    actionFor: (plan) => ({ href: "/sign-up", label: `Choose ${plan.name}` }),
    plans: defaultPricingPlans,
  },
  decorators: [
    (Story) => (
      <div className="bg-base-200 p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PlanCardList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The dashboard layout: a grid, with a tag on one card. */
export const Grid: Story = {
  args: {
    badgeFor: (plan) => (plan.id === "gold" ? "Current plan" : undefined),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(["Free", "Silver", "Gold", "Custom"]);
    await expect(canvas.getByText("Current plan")).toBeVisible();
    await expect(
      canvas.getByText(defaultPricingPlans[0].description),
    ).toBeVisible();
  },
};

/** The website layout: one row from `lg`, swiping on phones. */
export const Carousel: Story = {
  args: { layout: "carousel" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("link", { name: "Choose Silver" }),
    ).toHaveAttribute("href", "/sign-up");
  },
};

/** Only the plans passed in show, so a hidden plan simply isn't in the list. */
export const FewerPlans: Story = {
  args: { plans: defaultPricingPlans.slice(0, 2) },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByRole("heading", { level: 3 }),
    ).toHaveLength(2);
  },
};
