import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, within } from "storybook/test";

import { DashboardList } from "@/components/dashboard/dashboard-list/dashboard-list";
import { defaultPricingPlans } from "@/lib/subscription/plans";

import { AdminPlanRow } from "../admin-plan-row";

const meta = {
  title: "Admin/Plan Row",
  component: AdminPlanRow,
  args: {
    isFirst: false,
    isLast: false,
    onDelete: fn(),
    onMove: fn(),
    onToggleHidden: fn(),
    plan: defaultPricingPlans[1],
    position: 2,
  },
  decorators: [
    (Story) => (
      <div className="bg-base-200 p-6">
        <DashboardList
          columns={[
            { className: "col-span-1", label: "Order" },
            { className: "col-span-4", label: "Plan" },
            { className: "col-span-2", label: "Price" },
            { className: "col-span-2", label: "Customers" },
            { className: "col-span-3 text-right", label: "Actions" },
          ]}
          ordered
        >
          <Story />
        </DashboardList>
      </div>
    ),
  ],
} satisfies Meta<typeof AdminPlanRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An account plan: moves both ways and hides, but has no Delete. */
export const AccountPlan: Story = {
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Shown")).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Move Silver up" }),
    );
    await expect(args.onMove).toHaveBeenCalledWith(-1);

    await userEvent.click(
      canvas.getByRole("button", { name: "More actions for Silver" }),
    );
    const page = within(document.body);
    await userEvent.click(
      page.getByRole("menuitem", { name: "Hide from customers" }),
    );
    await expect(args.onToggleHidden).toHaveBeenCalled();
    await expect(
      page.queryByRole("menuitem", { name: "Delete" }),
    ).not.toBeInTheDocument();
  },
};

/** A hidden package at the end of the list: Show and a red Delete. */
export const HiddenPackage: Story = {
  args: {
    isLast: true,
    plan: { ...defaultPricingPlans[3], hidden: true },
    position: 4,
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Hidden")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Move Custom down" }),
    ).toBeDisabled();
    await userEvent.click(
      canvas.getByRole("button", { name: "More actions for Custom" }),
    );
    const page = within(document.body);
    await expect(
      page.getByRole("menuitem", { name: "Show to customers" }),
    ).toBeInTheDocument();
    await userEvent.click(page.getByRole("menuitem", { name: "Delete" }));
    await expect(args.onDelete).toHaveBeenCalled();
  },
};
