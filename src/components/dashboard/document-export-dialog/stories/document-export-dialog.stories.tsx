import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { getTemplateById } from "@/lib/market-place";
import { brokenLogo, logoFixtures } from "@/lib/storybook/logo-fixtures";
import type { MarketplaceTemplate } from "@/types/template";

import { DocumentExportDialog } from "../document-export-dialog";

const template = getTemplateById("classic-contract") as MarketplaceTemplate;

const meta = {
  title: "Dashboard/Document Export Dialog",
  component: DocumentExportDialog,
  args: {
    documentName: "Client Service Agreement",
    generatePdf: async () => new Blob(["pdf"], { type: "application/pdf" }),
    onClose: fn(),
    open: true,
    template,
    values: { title: "Lumina Events - DejaVue" },
  },
} satisfies Meta<typeof DocumentExportDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: "Download PDF" }),
    ).toBeVisible();
  },
};

export const SignedCopy: Story = {
  args: {
    documentName: "Client Service Agreement (signed)",
    fieldSlots: { recipientSignature: <p>Sam Rivera</p> },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: "Download PDF" }),
    ).toBeVisible();
  },
};

export const Generating: Story = {
  args: {
    generatePdf: () => new Promise(() => {}),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Preparing your document")).toBeVisible();
  },
};

export const Failure: Story = {
  args: {
    generatePdf: async () => Promise.reject(new Error("Generation failed")),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText("PDF could not be created"),
    ).toBeVisible();
  },
};

/** The logo is inlined before capture, so the export node never fetches it. */
export const WithLogo: Story = {
  args: {
    inlineLogo: async () => logoFixtures.wide.url,
    logo: brokenLogo,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: "Download PDF" }),
    ).toBeVisible();
    await expect(
      canvasElement.querySelector("img.document-logo")?.getAttribute("src"),
    ).toMatch(/^data:image\/png;base64,/);
  },
};

/** A logo that can't be inlined is left out; the export still succeeds. */
export const LogoUnavailable: Story = {
  args: {
    inlineLogo: async () => null,
    logo: brokenLogo,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole("button", { name: "Download PDF" }),
    ).toBeVisible();
    await expect(canvasElement.querySelector("img")).toBeNull();
  },
};

/** A failed inline lasts only until the dialog closes; the next export tries again. */
export const LogoRetriedOnReopen: Story = {
  args: { logo: brokenLogo },
  render: function Render(args) {
    const [open, setOpen] = useState(true);
    // Stable, so the dialog doesn't restart inlining on every render: the
    // first call fails, every later one succeeds.
    const [inlineLogo] = useState(() => {
      let calls = 0;
      return async () => (calls++ === 0 ? null : logoFixtures.wide.url);
    });

    return (
      <>
        <button
          onClick={() => setOpen(true)}
          type="button"
        >
          Export again
        </button>
        <DocumentExportDialog
          {...args}
          inlineLogo={inlineLogo}
          onClose={() => setOpen(false)}
          open={open}
        />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByRole("button", { name: "Download PDF" });
    await expect(canvasElement.querySelector("img")).toBeNull();

    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await userEvent.click(canvas.getByRole("button", { name: "Export again" }));

    await canvas.findByRole("button", { name: "Download PDF" });
    await expect(
      canvasElement.querySelector("img.document-logo")?.getAttribute("src"),
    ).toMatch(/^data:image\/png;base64,/);
  },
};
