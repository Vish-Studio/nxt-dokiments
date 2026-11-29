import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, within } from "storybook/test";

import { getSampleValues, getTemplateById } from "@/lib/market-place";
import { logoFixtures } from "@/lib/storybook/logo-fixtures";
import type { MarketplaceTemplate } from "@/types/template";

import { CvDocument } from "../cv-document";

const sample = getSampleValues("cv");

const meta = {
  title: "Commons/CV Document",
  component: CvDocument,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[794px] max-w-full bg-app-panel p-6">
        <Story />
      </div>
    ),
  ],
  args: {
    layout: "print",
    template: getTemplateById("classic-cv") as MarketplaceTemplate,
    values: sample,
  },
} satisfies Meta<typeof CvDocument>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Alex Morgan" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("meter", { name: "Financial Modelling: 90%" }),
    ).toBeVisible();
  },
};

export const Modern: Story = {
  args: { template: getTemplateById("modern-cv") as MarketplaceTemplate },
};

export const Brutalist: Story = {
  args: { template: getTemplateById("brutalist-cv") as MarketplaceTemplate },
};

export const Minimalist: Story = {
  args: { template: getTemplateById("minimalist-cv") as MarketplaceTemplate },
};

export const Empty: Story = {
  args: { values: {} },
};

export const OptionalSectionsOmitted: Story = {
  args: {
    values: {
      about: sample.about,
      experience: sample.experience,
      fullName: sample.fullName,
      jobTitle: sample.jobTitle,
      skills: sample.skills,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Education")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Languages")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Certificates")).not.toBeInTheDocument();
  },
};

export const Compact: Story = {
  args: { density: "compact", layout: "responsive" },
};

export const PlainSkillsAndCustomSection: Story = {
  args: { values: { ...sample, skillsDisplay: "list" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Volunteering" }),
    ).toBeVisible();
    await expect(
      canvas.queryByRole("meter", { name: "Financial Modelling: 90%" }),
    ).not.toBeInTheDocument();
    await expect(canvas.getByText("Financial Modelling")).toBeVisible();
  },
};

export const SkillsOmitted: Story = {
  args: { values: { ...sample, additional: "", skills: "" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole("heading", { name: "Skills" }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole("heading", { name: "Volunteering" }),
    ).not.toBeInTheDocument();
  },
};

/** In print the logo sits far right on the name's row, at every viewport width. */
export const WithLogo: Story = {
  args: { logo: logoFixtures.wide },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const logo = canvas.getByRole("img", { name: `${sample.fullName} logo` });
    const name = canvas.getByRole("heading", { level: 2 });

    await expect(logo.getBoundingClientRect().left).toBeGreaterThan(
      name.getBoundingClientRect().right,
    );
  },
};

export const WithLogoModern: Story = {
  args: {
    logo: logoFixtures.square,
    template: getTemplateById("modern-cv") as MarketplaceTemplate,
  },
};

export const WithLogoBrutalist: Story = {
  args: {
    logo: logoFixtures.tall,
    template: getTemplateById("brutalist-cv") as MarketplaceTemplate,
  },
};

export const WithLogoMinimalist: Story = {
  args: {
    logo: logoFixtures.wide,
    template: getTemplateById("minimalist-cv") as MarketplaceTemplate,
  },
};

/** On a phone the logo gets its own row above the avatar and name. */
export const WithLogoOnPhone: Story = {
  args: { layout: "responsive", logo: logoFixtures.wide },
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const logo = canvas.getByRole("img", { name: `${sample.fullName} logo` });
    const name = canvas.getByRole("heading", { level: 2 });

    await expect(logo.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      name.getBoundingClientRect().top,
    );
  },
};

export const WithLogoCompact: Story = {
  args: { density: "compact", layout: "responsive", logo: logoFixtures.wide },
};
