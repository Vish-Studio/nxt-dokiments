import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";

import { brokenLogo, logoFixtures } from "@/lib/storybook/logo-fixtures";

import { DocumentLogo } from "../document-logo";

const meta = {
  title: "Commons/DocumentLogo",
  component: DocumentLogo,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="flex w-[600px] justify-end bg-white p-6">
        <Story />
      </div>
    ),
  ],
  args: {
    alt: "Kestrel Studio logo",
    logo: logoFixtures.wide,
    variant: "standard",
  },
} satisfies Meta<typeof DocumentLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 770 x 300 shows at 123 x 48 in a standard header on desktop. */
export const Wide: Story = {
  play: async ({ canvas }) => {
    const image = canvas.getByRole("img", { name: "Kestrel Studio logo" });

    await expect(image).toHaveAttribute("width", "770");
    await expect(image).toHaveAttribute("height", "300");
    await expect(image).toHaveAttribute("draggable", "false");
  },
};

export const Square: Story = { args: { logo: logoFixtures.square } };

export const Tall: Story = { args: { logo: logoFixtures.tall } };

/** The CV's box is taller: 64 px from `sm` up. */
export const WideOnCv: Story = { args: { variant: "cv" } };

export const SquareOnCv: Story = {
  args: { logo: logoFixtures.square, variant: "cv" },
};

export const TallOnCv: Story = {
  args: { logo: logoFixtures.tall, variant: "cv" },
};

/** The PDF node's box, with no breakpoint classes. */
export const Print: Story = {
  args: { layout: "print" },
  play: async ({ canvas }) => {
    const image = canvas.getByRole("img");

    await expect(image).toHaveClass("max-h-12", "max-w-44");
    await expect(image.className).not.toContain("sm:");
  },
};

export const Compact: Story = {
  args: { density: "compact" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img")).toHaveClass("max-h-8", "max-w-28");
  },
};

export const OnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
};

/** A logo that fails to load leaves nothing behind: no icon, no alt text. */
export const Broken: Story = {
  args: { logo: brokenLogo },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector("img")).toBeNull());
  },
};

/** A logo from another site is never drawn. */
export const CrossOrigin: Story = {
  args: {
    logo: { ...logoFixtures.wide, url: "https://example.com/logo.png" },
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("img")).toBeNull();
  },
};
