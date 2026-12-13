import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, waitFor } from "storybook/test";

import { pages } from "@/lib/cms/content";

import { PageView } from "../page-view";

const meta = {
  title: "Website/PageView",
  component: PageView,
  tags: ["ai-generated"],
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof PageView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The homepage, built from `content/pages/home.json`. */
export const Home: Story = {
  args: { className: "landing", content: pages.home },
  play: async ({ canvas }) => {
    await waitFor(async () => {
      await expect(
        canvas.getByRole("heading", { name: /business documents/i }),
      ).toBeVisible();
    });
    await expect(
      canvas.getByRole("heading", { name: /questions, answered/i }),
    ).toBeInTheDocument();
  },
};

export const ForStudents: Story = {
  args: { className: "students-page", content: pages["for-students"] },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: /your first cv/i }),
    ).toBeVisible();
  },
};

export const ForCompanies: Story = {
  args: { className: "companies-page", content: pages["for-companies"] },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: /professional paperwork/i }),
    ).toBeVisible();
  },
};

export const Features: Story = {
  args: { className: "features-page", content: pages.features },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: /every feature/i }),
    ).toBeVisible();
  },
};

export const Templates: Story = {
  args: { className: "templates-page", content: pages.templates },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: /ready to start/i }),
    ).toBeVisible();
  },
};
