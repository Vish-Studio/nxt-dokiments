import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";

import { AdminAuditView } from "@/components/admin/admin-audit-view/admin-audit-view";
import { AdminBannerSlideEditor } from "@/components/admin/admin-banner-slide-editor/admin-banner-slide-editor";
import { AdminDocumentsView } from "@/components/admin/admin-documents-view/admin-documents-view";
import { AdminFeedbackView } from "@/components/admin/admin-feedback-view/admin-feedback-view";
import { AdminInvoiceRunEditor } from "@/components/admin/admin-invoice-run-editor/admin-invoice-run-editor";
import { AdminInvoicesView } from "@/components/admin/admin-invoices-view/admin-invoices-view";
import { AdminMarketplaceBannerView } from "@/components/admin/admin-marketplace-banner-view/admin-marketplace-banner-view";
import { AdminNewsletterView } from "@/components/admin/admin-newsletter-view/admin-newsletter-view";
import { AdminNotificationsView } from "@/components/admin/admin-notifications-view/admin-notifications-view";
import { AdminOverviewView } from "@/components/admin/admin-overview-view/admin-overview-view";
import { AdminPlanEditor } from "@/components/admin/admin-plan-editor/admin-plan-editor";
import { AdminPlansView } from "@/components/admin/admin-plans-view/admin-plans-view";
import { AdminPromotionEditor } from "@/components/admin/admin-promotion-editor/admin-promotion-editor";
import { AdminPromotionsView } from "@/components/admin/admin-promotions-view/admin-promotions-view";
import { AdminSharingDetailView } from "@/components/admin/admin-sharing-detail-view/admin-sharing-detail-view";
import { AdminSharingView } from "@/components/admin/admin-sharing-view/admin-sharing-view";
import { AdminSystemView } from "@/components/admin/admin-system-view/admin-system-view";
import { AdminTemplatesView } from "@/components/admin/admin-templates-view/admin-templates-view";
import { AdminUserDetailView } from "@/components/admin/admin-user-detail-view/admin-user-detail-view";
import { AdminUsersView } from "@/components/admin/admin-users-view/admin-users-view";
import { AppShell } from "@/components/dashboard/app-shell/app-shell";
import { adminPortalEnabled } from "@/lib/admin/feature-flag";
import { listSampleCampaigns } from "@/lib/admin/promotions/dummy-data";
import {
  getSampleShareLookup,
  SAMPLE_SHARE_ID,
} from "@/lib/admin/sharing/dummy-data";
import { marketplaceTemplates } from "@/lib/market-place";
import { templateStyles } from "@/lib/market-place/styles";
import {
  defaultPricingPlans,
  type PlanPricing,
} from "@/lib/subscription/plans";
import {
  adminStoryAccountCounts,
  adminStoryAccounts,
  adminStoryAuditEntries,
  adminStoryFeedback,
  adminStoryInvoiceRecords,
  adminStoryInvoiceRuns,
  adminStorySubscribers,
  adminStorySystem,
} from "@/lib/storybook/admin-fixtures";
import { useAdminPromotionsStore } from "@/stores/admin-promotions-store";
import { useAdminShareLookupStore } from "@/stores/admin-share-lookup-store";
import { useAuthStore } from "@/stores/auth-store";

/** Signs in a superadmin and answers the admin routes with fixtures. */
const seedSuperadmin = () => {
  useAuthStore.setState({
    status: "authenticated",
    user: {
      displayName: "Anthony Alverizko",
      email: "anthony@dokiments.test",
      provider: "password",
      role: "superadmin",
      uid: "u_admin_anthony",
    },
  });
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/api/admin/plans")) {
      // A save answers what was sent, as the route stores it.
      const saved = init?.body
        ? (JSON.parse(String(init.body)) as { plans: PlanPricing[] })
        : null;
      return new Response(
        JSON.stringify({
          catalog: {
            isDefault: !saved,
            plans: saved?.plans ?? defaultPricingPlans,
            updateTime: saved ? "2026-12-14T10:05:00.000Z" : null,
          },
        }),
      );
    }
    const body = url.includes("/api/admin/users/")
      ? {
          user: {
            account: adminStoryAccounts[0],
            feedback: adminStoryFeedback.filter(
              (entry) => entry.uid === adminStoryAccounts[0].uid,
            ),
          },
        }
      : url.endsWith("/payment")
        ? {
            invoice: {
              ...adminStoryInvoiceRecords[2],
              paidAt: Date.now(),
              paidBy: "u_admin_anthony",
              paymentNote: "MCB transfer 5520",
            },
          }
        : url.includes("/api/admin/invoices/history")
          ? {
              invoices: url.includes("uid=")
                ? adminStoryInvoiceRecords.filter((record) =>
                    url.endsWith(`uid=${record.uid}`),
                  )
                : adminStoryInvoiceRecords,
            }
          : url.includes("/api/admin/invoices/")
            ? { run: adminStoryInvoiceRuns[0] }
            : url.includes("/api/admin/invoices")
              ? { runs: adminStoryInvoiceRuns }
              : url.includes("/api/admin/feedback")
                ? { feedback: adminStoryFeedback }
                : url.includes("/api/admin/account-list")
                  ? {
                      page: {
                        accounts: adminStoryAccounts,
                        nextCursor: null,
                        total: adminStoryAccounts.length,
                      },
                    }
                  : url.includes("/api/admin/billing-accounts")
                    ? { accounts: adminStoryAccounts }
                    : url.includes("/api/admin/account-counts")
                      ? { counts: adminStoryAccountCounts }
                      : url.includes("/api/admin/audit")
                        ? {
                            page: {
                              entries: adminStoryAuditEntries,
                              nextCursor: null,
                            },
                          }
                        : url.includes("/api/admin/newsletter")
                          ? {
                              newsletter: {
                                subscribers: adminStorySubscribers,
                                withAccount: adminStorySubscribers
                                  .slice(0, 2)
                                  .map((subscriber) => subscriber.id),
                              },
                            }
                          : url.includes("/api/admin/system")
                            ? { system: adminStorySystem }
                            : url.includes("/api/templates")
                              ? {
                                  styles: templateStyles,
                                  templates: marketplaceTemplates,
                                }
                              : { notifications: [] };
    return new Response(JSON.stringify(body));
  }) as typeof window.fetch;
};

const meta = {
  title: "Admin/Portal",
  component: AppShell,
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true } },
  beforeEach: seedSuperadmin,
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The app for a superadmin: one extra "Admin portal" row above Settings, only
 * while `NEXT_PUBLIC_ADMIN_PORTAL_ENABLED` is `"true"`. With the flag off the
 * sidebar is exactly the customer's.
 */
export const AppSidebarForSuperadmin: Story = {
  args: { activeItem: "Dashboard", title: "Dashboard" },
  play: async ({ canvas }) => {
    const [settings] = await canvas.findAllByRole("link", {
      name: /settings/i,
    });
    await expect(settings).toBeVisible();

    const adminRows = canvas.queryAllByRole("link", { name: /admin portal/i });
    if (adminPortalEnabled) {
      await expect(adminRows[0]).toBeVisible();
    } else {
      await expect(adminRows).toHaveLength(0);
    }
  },
};

export const Overview: Story = {
  args: {
    activeItem: "Overview",
    area: "admin",
    children: <AdminOverviewView />,
    title: "Overview",
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Paid subscribers")).toBeVisible();
    await expect(canvas.getByRole("link", { name: /open app/i })).toBeVisible();
  },
};

export const Users: Story = {
  args: {
    activeItem: "Users",
    area: "admin",
    children: <AdminUsersView />,
    title: "Users",
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Sofia Brandt")).toBeVisible();
  },
};

/** Invoice runs for monthly subscribers, with real subscriber totals. */
export const Invoices: Story = {
  args: {
    activeItem: "Invoices",
    area: "admin",
    children: <AdminInvoicesView />,
    title: "Invoices",
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Monthly subscribers")).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "New invoice run" }),
    ).toBeVisible();
    await expect(canvas.getByText("Monthly subscriptions")).toBeVisible();
    await expect(
      canvas.getByRole("heading", { name: /subscribers in/i }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("heading", { name: "All invoices" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Open Maya Laurent" }),
    ).toBeVisible();
    await expect(canvas.getByText("Awaiting payment")).toBeVisible();
    await expect(canvas.getAllByText("Paid").length).toBeGreaterThan(0);
    await expect(canvas.getAllByText("Undeliverable").length).toBeGreaterThan(
      0,
    );
  },
};

/** Phones: subscribers and invoices stack into cards. */
export const InvoicesPhone: Story = {
  ...Invoices,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/**
 * Editing the monthly run: the invoice is filled with the app's own document
 * form, per-subscriber fields are locked, and each subscriber's copy is previewed.
 */
export const InvoiceRunEditor: Story = {
  args: {
    activeItem: "Invoices",
    area: "admin",
    back: { href: "/admin/invoices", label: "Invoices" },
    children: <AdminInvoiceRunEditor runId="run_monthly" />,
    title: "Edit invoice run",
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(/^Invoice 1 of/)).toBeVisible();
    await expect(
      (await canvas.findAllByText("Filled for each subscriber"))[0],
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Schedule" }),
    ).toBeVisible();
  },
};

/** A new run: the name is required before it can be scheduled. */
export const InvoiceRunNew: Story = {
  args: {
    activeItem: "Invoices",
    area: "admin",
    back: { href: "/admin/invoices", label: "Invoices" },
    children: <AdminInvoiceRunEditor runId="new" />,
    title: "New invoice run",
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Schedule" }),
    );
    await expect(await canvas.findByText("Add a name.")).toBeVisible();
    await expect(canvas.getByText("Pick a day.")).toBeVisible();
  },
};

/** Totals, then the inbox: choosing a message shows it in the reading pane. */
export const Feedback: Story = {
  args: {
    activeItem: "Feedback",
    area: "admin",
    children: <AdminFeedbackView />,
    title: "Feedback",
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("All messages")).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Read message from Priya Nair" }),
    );
    await expect(
      canvas.getByRole("link", { name: "Reply by email" }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("mailto:priya@nair.test"),
    );
  },
};

/** Phones: the list fills the page and a message opens in a side panel. */
export const FeedbackPhone: Story = {
  args: {
    activeItem: "Feedback",
    area: "admin",
    children: <AdminFeedbackView />,
    title: "Feedback",
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** The slides list: the live carousel on top, then slides by status. */
export const MarketplaceBanner: Story = {
  args: {
    activeItem: "Marketplace banner",
    area: "admin",
    children: <AdminMarketplaceBannerView />,
    title: "Marketplace banner",
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("What customers see on the Marketplace"),
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "Edit" }).length,
    ).toBeGreaterThan(0);
  },
};

/** A blank draft: publishing without a title is stopped and explained. */
export const MarketplaceBannerNewSlide: Story = {
  args: {
    activeItem: "Marketplace banner",
    area: "admin",
    back: { href: "/admin/marketplace-banner", label: "Marketplace banner" },
    children: <AdminBannerSlideEditor slideId="new" />,
    title: "New slide",
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: /publish/i }),
    );
    await expect(await canvas.findByText("Add a title.")).toBeVisible();
  },
};

/** Editing a live slide: the preview follows the form, and saving asks first. */
export const MarketplaceBannerEditLiveSlide: Story = {
  args: {
    activeItem: "Marketplace banner",
    area: "admin",
    back: { href: "/admin/marketplace-banner", label: "Marketplace banner" },
    children: <AdminBannerSlideEditor slideId="launch-offer" />,
    title: "Edit slide",
  },
  play: async ({ canvas, userEvent }) => {
    const title = await canvas.findByLabelText(/^Title/);
    await userEvent.clear(title);
    await userEvent.type(title, "Templates for every job");
    await expect(
      canvas.getAllByText("Templates for every job").length,
    ).toBeGreaterThan(0);
    await userEvent.click(canvas.getByRole("button", { name: "Save changes" }));
    await expect(
      await within(document.body).findByText(
        "Save changes to this live slide?",
      ),
    ).toBeVisible();
  },
};

export const System: Story = {
  args: {
    activeItem: "System",
    area: "admin",
    children: <AdminSystemView />,
    title: "System",
  },
};

export const UserDetail: Story = {
  args: {
    activeItem: "Users",
    area: "admin",
    back: { href: "/admin/users", label: "Users" },
    children: <AdminUserDetailView uid={adminStoryAccounts[0].uid} />,
    title: "Account",
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText("Private to the account"),
    ).toBeVisible();
    await expect(
      canvas.getByRole("heading", { name: "Billing" }),
    ).toBeVisible();
    await expect(canvas.getByText("$12 a month")).toBeVisible();
    await expect(
      canvas.getByRole("heading", { name: "Invoices" }),
    ).toBeVisible();
    await expect(canvas.getAllByText(/^DOK-\d{6}-8FK2QL9X$/)).toHaveLength(3);
  },
};

/** Phones: billing and the invoice list stack under the account. */
export const UserDetailPhone: Story = {
  ...UserDetail,
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** Marking an unpaid invoice paid, with a bank reference. */
export const UserDetailMarkPaid: Story = {
  ...UserDetail,
  play: async ({ canvas, canvasElement }) => {
    const number = adminStoryInvoiceRecords[2].invoiceNumber;
    await userEvent.click(
      await canvas.findByRole("button", { name: `Mark ${number} paid` }),
    );

    const dialog = within(canvasElement.ownerDocument.body);
    await expect(
      await dialog.findByRole("heading", { name: `Mark ${number} paid?` }),
    ).toBeVisible();
    await userEvent.type(
      dialog.getByLabelText("Payment reference (optional)"),
      "MCB transfer 5520",
    );
    await userEvent.click(dialog.getByRole("button", { name: "Mark paid" }));
    // The toaster repeats its message for screen readers.
    const [toast] = await dialog.findAllByText(`${number} marked paid.`);
    await expect(toast).toBeVisible();
    await expect(
      dialog.queryByRole("heading", { name: `Mark ${number} paid?` }),
    ).not.toBeInTheDocument();
  },
};

/** The plan cards in order, with Edit and a ⋮ menu; only packages can be deleted. */
export const Plans: Story = {
  args: {
    activeItem: "Plans",
    area: "admin",
    children: <AdminPlansView />,
    title: "Plans",
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByRole("heading", { name: "Plan cards" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Add plan" }),
    ).toHaveAttribute("href", "/admin/plans/new");
    await expect(
      await canvas.findByRole("button", { name: "Move Free up" }),
    ).toBeDisabled();

    // Gold is an account plan: it can be hidden, never deleted.
    await userEvent.click(
      canvas.getByRole("button", { name: "More actions for Gold" }),
    );
    const page = within(document.body);
    await expect(
      page.getByRole("menuitem", { name: "Hide from customers" }),
    ).toBeInTheDocument();
    await expect(
      page.queryByRole("menuitem", { name: "Delete" }),
    ).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
  },
};

/** Deleting a package asks first, then saves the list without it. */
export const PlansDeletePackage: Story = {
  args: Plans.args,
  play: async ({ canvas, userEvent }) => {
    const page = within(document.body);
    await userEvent.click(
      await canvas.findByRole("button", { name: "More actions for Custom" }),
    );
    await userEvent.click(page.getByRole("menuitem", { name: "Delete" }));
    await expect(
      await canvas.findByRole("heading", { name: "Delete Custom?" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Delete plan" }));
    await expect(
      (await page.findAllByText("Custom deleted."))[0],
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole("button", { name: "More actions for Custom" }),
    ).not.toBeInTheDocument();
  },
};

/** Editing the Custom package, as an admin first opens it. */
export const PlanEditPackage: Story = {
  args: {
    activeItem: "Plans",
    area: "admin",
    back: { href: "/admin/plans", label: "Plans" },
    children: <AdminPlanEditor planId="custom" />,
    title: "Edit plan",
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByLabelText(/^Before the price/)).toHaveValue(
      "Starting from",
    );
    await expect(
      canvas.getByText(/A package is sold by contacting us/),
    ).toBeVisible();
  },
};

/** Editing Silver: the preview follows the form, and saving asks first. */
export const PlanEditCore: Story = {
  args: {
    activeItem: "Plans",
    area: "admin",
    back: { href: "/admin/plans", label: "Plans" },
    children: <AdminPlanEditor planId="silver" />,
    title: "Edit plan",
  },
  play: async ({ canvas, userEvent }) => {
    const price = await canvas.findByLabelText("Price");
    await expect(price).toHaveValue("$15.99");
    await expect(canvas.getByText(/is an account plan/)).toBeVisible();
    await userEvent.clear(price);
    await userEvent.type(price, "$19.99");
    const preview = within(canvas.getByRole("region", { name: "Preview" }));
    await expect(preview.getByText("$19.99")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Save changes" }));
    await expect(
      await canvas.findByRole("heading", {
        name: "Save changes to this plan?",
      }),
    ).toBeVisible();
  },
};

/** A new package: an empty form is refused field by field. */
export const PlanNewPackage: Story = {
  args: {
    activeItem: "Plans",
    area: "admin",
    back: { href: "/admin/plans", label: "Plans" },
    children: <AdminPlanEditor planId="new" />,
    title: "New plan",
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Add plan" }),
    );
    await expect(await canvas.findByText(/Add a name of up to/)).toBeVisible();
    await expect(canvas.getByText(/List 1 to 12 features/)).toBeVisible();
    await expect(
      canvas.queryByRole("heading", { name: "Add this plan?" }),
    ).not.toBeInTheDocument();

    await userEvent.type(canvas.getByLabelText(/^Name/), "Agency");
    await userEvent.type(canvas.getByLabelText(/^Price/), "$199");
    await userEvent.type(
      canvas.getByLabelText(/^Line under the price/),
      "For agencies running many client brands.",
    );
    await userEvent.type(
      canvas.getByLabelText(/^Features, one per line/),
      "Everything in Gold{Enter}Ten brand logos",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Add plan" }));
    await expect(
      await canvas.findByRole("heading", { name: "Add this plan?" }),
    ).toBeVisible();
  },
};

/** An ID that isn't in the list shows "Plan not found". */
export const PlanNotFound: Story = {
  args: {
    activeItem: "Plans",
    area: "admin",
    back: { href: "/admin/plans", label: "Plans" },
    children: <AdminPlanEditor planId="missing" />,
    title: "Edit plan",
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "Plan not found" }),
    ).toBeVisible();
  },
};

export const Templates: Story = {
  args: {
    activeItem: "Templates",
    area: "admin",
    children: <AdminTemplatesView />,
    title: "Templates",
  },
};

export const Documents: Story = {
  args: {
    activeItem: "Documents",
    area: "admin",
    children: <AdminDocumentsView />,
    title: "Documents",
  },
};

/** Totals only: no document, owner or recipient anywhere, and small counts hidden. */
export const Sharing: Story = {
  args: {
    activeItem: "Sharing",
    area: "admin",
    children: <AdminSharingView />,
    title: "Sharing",
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByText("Overview only.")).toBeVisible();
    await expect(canvas.getAllByText("Fewer than 5")[0]).toBeVisible();
    await expect(
      canvasElement.querySelector(".admin-sharing-view")?.textContent,
    ).not.toMatch(/@/);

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
  },
};

/** Opening a share by URL asks for the support request before showing anything. */
export const SharingLookupNeedsReason: Story = {
  args: {
    activeItem: "Sharing",
    area: "admin",
    back: { href: "/admin/sharing", label: "Sharing" },
    children: (
      <AdminSharingDetailView lookup={getSampleShareLookup(SAMPLE_SHARE_ID)!} />
    ),
    title: `Share ${SAMPLE_SHARE_ID}`,
  },
  beforeEach: () => {
    useAdminShareLookupStore.setState({ lookups: [] });
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Why are you looking?")).toBeVisible();
    await expect(canvas.queryByText("Recipients")).toBeNull();

    await userEvent.type(
      canvas.getByLabelText("Support request"),
      "Feedback from the owner, 28/11",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Show status" }));
    await expect(await canvas.findByText("Recipient 1")).toBeVisible();
    await expect(canvas.getByText("Contents stay private")).toBeVisible();
  },
};

/** A recorded lookup: status and dates, recipients numbered, contents locked. */
export const SharingLookup: Story = {
  args: {
    activeItem: "Sharing",
    area: "admin",
    back: { href: "/admin/sharing", label: "Sharing" },
    children: (
      <AdminSharingDetailView lookup={getSampleShareLookup(SAMPLE_SHARE_ID)!} />
    ),
    title: `Share ${SAMPLE_SHARE_ID}`,
  },
  beforeEach: () => {
    useAdminShareLookupStore.setState({
      lookups: [
        {
          at: Date.now(),
          reason: "Feedback from the owner, 28/11",
          shareId: SAMPLE_SHARE_ID,
        },
      ],
    });
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByText("Recipient 2")).toBeVisible();
    await expect(
      canvasElement.querySelector(".admin-sharing-detail-view")?.textContent,
    ).not.toMatch(/@/);
  },
};

export const Newsletter: Story = {
  args: {
    activeItem: "Newsletter",
    area: "admin",
    children: <AdminNewsletterView />,
    title: "Newsletter",
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("jo@harbour.test")).toBeVisible();
    await expect(await canvas.findByText("Also have an account")).toBeVisible();
    await expect(canvas.queryByText("Not available")).toBeNull();
  },
};

/** Campaigns with their status, New campaign and Edit on each. */
export const Promotions: Story = {
  args: {
    activeItem: "Promotions",
    area: "admin",
    children: <AdminPromotionsView />,
    title: "Promotions",
  },
  beforeEach: () => {
    useAdminPromotionsStore.setState({ campaigns: listSampleCampaigns() });
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: "New campaign" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Edit Launch Promo" }),
    ).toBeVisible();
    await expect(canvas.getByText("Scheduled")).toBeVisible();
  },
};

/** A new campaign: required fields are checked before publishing. */
export const PromotionNewCampaign: Story = {
  args: {
    activeItem: "Promotions",
    area: "admin",
    back: { href: "/admin/promotions", label: "Promotions" },
    children: <AdminPromotionEditor campaignId="new" />,
    title: "New campaign",
  },
  beforeEach: () => {
    useAdminPromotionsStore.setState({ campaigns: listSampleCampaigns() });
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByLabelText("Code"), "vishdok2026!");
    await userEvent.click(canvas.getByRole("button", { name: /publish/i }));
    await expect(await canvas.findByText("Add a name.")).toBeVisible();
    await expect(
      canvas.getByText("This code is already in use."),
    ).toBeVisible();
  },
};

/** Editing the live launch campaign: the preview follows the form, and saving asks first. */
export const PromotionEditLiveCampaign: Story = {
  args: {
    activeItem: "Promotions",
    area: "admin",
    back: { href: "/admin/promotions", label: "Promotions" },
    children: <AdminPromotionEditor campaignId="launch-2026" />,
    title: "Edit campaign",
  },
  beforeEach: () => {
    useAdminPromotionsStore.setState({ campaigns: listSampleCampaigns() });
  },
  play: async ({ canvas, userEvent }) => {
    const name = await canvas.findByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Launch week");
    await expect(
      canvas.getByText("Launch week", { selector: "p" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Stop campaign" }),
    ).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Save changes" }));
    await expect(
      await within(document.body).findByText(
        "Save changes to this live campaign?",
      ),
    ).toBeVisible();
  },
};

export const Notifications: Story = {
  args: {
    activeItem: "Notifications",
    area: "admin",
    children: <AdminNotificationsView />,
    title: "Notifications",
  },
};

export const AuditLog: Story = {
  args: {
    activeItem: "Audit log",
    area: "admin",
    children: <AdminAuditView />,
    title: "Audit log",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText("Sent invoice run")).toBeVisible();
    await expect(canvas.getByText("Deleted account")).toBeVisible();
    await expect(canvas.queryByText("Sample data")).toBeNull();
  },
};
