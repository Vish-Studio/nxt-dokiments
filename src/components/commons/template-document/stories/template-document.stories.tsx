import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { getTemplateById } from "@/lib/market-place";
import { logoFixtures } from "@/lib/storybook/logo-fixtures";
import type { MarketplaceTemplate } from "@/types/template";

import { TemplateDocument } from "../template-document";

const template = getTemplateById("classic-contract") as MarketplaceTemplate;

const meta = {
  title: "Commons/Template Document",
  component: TemplateDocument,
  tags: ["ai-generated"],
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[600px] max-w-full bg-app-panel p-6">
        <Story />
      </div>
    ),
  ],
  args: { template },
} satisfies Meta<typeof TemplateDocument>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Filled: Story = {
  args: {
    values: {
      fromName: "Dokiments Studio",
      scope: "Design and build a marketing website.",
      title: "Website Build Agreement",
      toName: "Acme Co.",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Website Build Agreement")).toBeVisible();
    await expect(canvas.getByText("Acme Co.")).toBeVisible();
  },
};

/** A filled sender signature uses the script font; in the editor an empty one keeps the muted placeholder. */
export const SenderSignature: Story = {
  args: { showPlaceholders: true, values: { senderSignature: "John Smith" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("John Smith")).toHaveClass("font-signature");
    await expect(canvas.getByText("Name / signature")).not.toHaveClass(
      "font-signature",
    );
  },
};

export const ModernStyle: Story = {
  args: { template: getTemplateById("modern-invoice") as MarketplaceTemplate },
};

export const LetterOrder: Story = {
  args: {
    template: getTemplateById("classic-formal-business-letter") as MarketplaceTemplate,
    values: { fromName: "Studio", fromAddress: "12 Studio Lane", toName: "Acme", toAddress: "24 Market Street", salutation: "Dear Amelia,", body: "We confirm the renewal.", closing: "Sincerely,", senderSignature: "John Smith" },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = canvas.getByText("We confirm the renewal.");
    await expect(canvas.queryByText("From address")).not.toBeInTheDocument();
    await expect(canvas.getByText("Dear Amelia,").compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await expect(body.compareDocumentPosition(canvas.getByText("Sincerely,")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
};

export const InvoiceOrder: Story = {
  args: {
    template: getTemplateById("classic-invoice") as MarketplaceTemplate,
    values: { items: "Design services — 1 — $100", total: "$100", paymentInstructions: "Bank transfer" },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const total = canvas.getByText("$100");
    await expect(canvas.getByText("Design services — 1 — $100").compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await expect(total.compareDocumentPosition(canvas.getByText("Bank transfer")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
};

/** Saved, shared and exported renders leave empty fields blank: no placeholder text. */
export const SavedLeavesEmptyFieldsBlank: Story = {
  args: { values: { toName: "Acme Co." } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Acme Co.")).toBeVisible();
    await expect(canvas.queryByText("Name / signature")).toBeNull();
    await expect(canvas.queryByText("—")).toBeNull();
  },
};

/** The editor preview after a save attempt: empty fields show their placeholder in a yellow highlight. */
export const HighlightsEmptyFields: Story = {
  args: {
    highlightedFields: new Set(["senderSignature"]),
    showPlaceholders: true,
    values: { toName: "Acme Co." },
  },
  play: async ({ canvasElement }) => {
    const marks = canvasElement.querySelectorAll("mark.template-document-missing");
    // Only the listed field is highlighted, even though other empty fields
    // share its placeholder text.
    await expect(marks).toHaveLength(1);
    await expect(marks[0]).toHaveTextContent("Name / signature");
  },
};

const logoValues = {
  fromName: "Kestrel Studio",
  title: "Website Build Agreement",
  toName: "Acme Co.",
};

/** A document's logo sits at the far right of the header, beside the title. */
export const WithLogo: Story = {
  args: { logo: logoFixtures.wide, values: logoValues },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const logo = canvas.getByRole("img", { name: "Kestrel Studio logo" });
    const title = canvas.getByRole("heading", {
      name: "Website Build Agreement",
    });

    await expect(logo).toBeVisible();
    await expect(logo.getBoundingClientRect().left).toBeGreaterThan(
      title.getBoundingClientRect().right,
    );
  },
};

/** Shown as uploaded on the black band; no plate or filter is added. */
export const WithLogoModern: Story = {
  args: {
    logo: logoFixtures.square,
    template: getTemplateById("modern-invoice") as MarketplaceTemplate,
    values: { ...logoValues, title: "INV-2026-014" },
  },
};

export const WithLogoBrutalist: Story = {
  args: {
    logo: logoFixtures.tall,
    template: getTemplateById("brutalist-quotation") as MarketplaceTemplate,
    values: { ...logoValues, title: "Q-2026-031" },
  },
};

export const WithLogoMinimalist: Story = {
  args: {
    logo: logoFixtures.wide,
    template: getTemplateById("minimalist-proposal") as MarketplaceTemplate,
    values: { ...logoValues, title: "Brand refresh proposal" },
  },
};

/** A long title wraps in its own column and never runs under the logo. */
export const WithLogoLongTitle: Story = {
  args: {
    logo: logoFixtures.wide,
    values: {
      ...logoValues,
      title:
        "Master services agreement for the design, build and support of the Acme Co. customer portal",
    },
  },
};

export const WithLogoOnPhone: Story = {
  args: { logo: logoFixtures.wide, values: logoValues },
  decorators: [
    (Story) => (
      <div className="w-full bg-app-panel p-3">
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: "mobile1", isRotated: false } },
  // Full width, so the page fits the phone instead of the fixed wrapper.
  parameters: { layout: "fullscreen" },
};
