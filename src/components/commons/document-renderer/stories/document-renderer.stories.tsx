import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { getSampleValues, getTemplateById } from "@/lib/market-place";
import { documentLogoAlt } from "@/lib/branding/document-logo-alt";
import { writeCvList } from "@/lib/market-place/cv-lists";
import { logoFixtures } from "@/lib/storybook/logo-fixtures";
import { resolve, type ResolveOptions } from "@/lib/template-engine";
import {
  fromLegacyStyle,
  fromLegacyTemplate,
  legacyTypeLabel,
} from "@/lib/template-engine/legacy";
import type { DocumentLogoSource } from "@/types/branding";
import type { MarketplaceTemplate } from "@/types/template";

import { DocumentRenderer } from "../document-renderer";

/** Resolves a catalog template the way `TemplateDocument` does with the engine on. */
const resolved = (
  templateId: string,
  values?: Record<string, string>,
  options: Partial<ResolveOptions> = {},
  logo?: DocumentLogoSource,
) => {
  const template = getTemplateById(templateId) as MarketplaceTemplate;
  const documentValues = values ?? getSampleValues(template.documentType);

  return resolve({
    definition: fromLegacyTemplate(template, {}).definition,
    ...(logo
      ? {
          logo: {
            alt: documentLogoAlt(template.documentType, documentValues),
            height: logo.height,
            src: logo.url,
            width: logo.width,
          },
        }
      : {}),
    options,
    templateName: template.name,
    theme: fromLegacyStyle(template.style),
    typeName: legacyTypeLabel(template.documentType),
    values: documentValues,
  });
};

const meta = {
  title: "Commons/Document Renderer",
  component: DocumentRenderer,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-full max-w-[600px] bg-app-panel p-6">
        <Story />
      </div>
    ),
  ],
  args: { resolved: resolved("classic-invoice") },
} satisfies Meta<typeof DocumentRenderer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A classic invoice with the catalog's sample values. */
export const ClassicInvoice: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Invoice",
    );
    await expect(canvas.getByText("Acme Co.")).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Items" })).toBeVisible();
  },
};

export const ModernContract: Story = {
  args: { resolved: resolved("modern-contract") },
};

export const BrutalistQuotation: Story = {
  args: { resolved: resolved("brutalist-quotation") },
};

export const MinimalistLetter: Story = {
  args: { resolved: resolved("minimalist-formal-business-letter") },
  play: async ({ canvasElement }) => {
    // The letter's section headings stay for screen readers but are hidden.
    await expect(
      within(canvasElement).getByRole("heading", { name: "Letter body" }),
    ).toHaveClass("sr-only");
  },
};

/** The editor preview: empty fields show placeholders, and missing ones are marked. */
export const EditorPreview: Story = {
  args: {
    resolved: resolved(
      "classic-contract",
      { fromName: "Dokiments Studio" },
      {
        density: "compact",
        highlightedFields: new Set(["toName", "scope"]),
        showPlaceholders: true,
      },
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Client or counterparty").tagName).toBe(
      "MARK",
    );
    await expect(
      canvas.getByText("Describe services and deliverables...").tagName,
    ).toBe("MARK");
  },
};

/** The layout the PDF export captures: grids keep two columns at any width. */
export const Print: Story = {
  args: {
    resolved: resolved("classic-proposal", undefined, { layout: "print" }),
  },
};

/** A recipient's signing input replaces the recipient signature's value. */
export const WithSlot: Story = {
  args: {
    resolved: resolved("classic-nda"),
    slots: {
      recipientSignature: <input aria-label="Type your name to sign" />,
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("textbox", {
        name: "Type your name to sign",
      }),
    ).toBeVisible();
  },
};

/** The sidebar frame: the CV's profile header, main column and aside. */
export const ModernCv: Story = {
  args: { resolved: resolved("modern-cv") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Experience" }),
    ).toBeVisible();
    await expect(canvas.getAllByRole("meter").length).toBeGreaterThan(0);
  },
};

/** Skills drawn as chips when the author picks a plain list. */
export const CvWithSkillChips: Story = {
  args: {
    resolved: resolved("classic-cv", {
      fullName: "Amelia Joseph",
      jobTitle: "Financial analyst",
      skills: writeCvList([
        { level: "80", name: "Excel" },
        { level: "70", name: "Power BI" },
      ]),
      skillsDisplay: "list",
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Excel").tagName).toBe("LI");
    await expect(
      canvas.queryByRole("meter", { name: /Excel/ }),
    ).not.toBeInTheDocument();
  },
};

export const OnPhone: Story = {
  args: { resolved: resolved("modern-invoice") },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const CvOnPhone: Story = {
  args: { resolved: resolved("minimalist-cv") },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** The document's logo, far right in the header, through the engine. */
export const WithLogo: Story = {
  args: {
    resolved: resolved(
      "classic-invoice",
      { ...getSampleValues("invoice"), fromName: "Kestrel Studio" },
      {},
      logoFixtures.wide,
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "Kestrel Studio logo" }),
    ).toBeVisible();
  },
};

export const WithLogoPrint: Story = {
  args: {
    resolved: resolved(
      "modern-quotation",
      undefined,
      { layout: "print" },
      logoFixtures.square,
    ),
  },
};

export const WithLogoOnPhone: Story = {
  args: {
    resolved: resolved("brutalist-invoice", undefined, {}, logoFixtures.wide),
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

export const CvWithLogo: Story = {
  args: {
    resolved: resolved("minimalist-cv", undefined, {}, logoFixtures.wide),
  },
};

/** On a phone the CV's logo gets its own row above the avatar and name. */
export const CvWithLogoOnPhone: Story = {
  args: {
    resolved: resolved("classic-cv", undefined, {}, logoFixtures.tall),
  },
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
