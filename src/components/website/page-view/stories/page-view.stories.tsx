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

/** Waits for the page's `h1`, which fades in with the hero. */
const expectPageTitle = (
  canvas: Parameters<NonNullable<Story["play"]>>[0]["canvas"],
  name: RegExp,
) =>
  waitFor(() =>
    expect(canvas.getByRole("heading", { level: 1, name })).toBeVisible(),
  );

/** The homepage, built from `content/pages/home.json`. */
export const Home: Story = {
  args: { className: "landing", content: pages.home },
  play: async ({ canvas }) => {
    await expectPageTitle(canvas, /business documents/i);
    await expect(
      canvas.getByRole("heading", { name: /questions, answered/i }),
    ).toBeInTheDocument();
  },
};

export const ForStudents: Story = {
  args: { className: "students-page", content: pages["for-students"] },
  play: async ({ canvas }) => {
    await expectPageTitle(canvas, /your first cv/i);
  },
};

export const ForCompanies: Story = {
  args: { className: "companies-page", content: pages["for-companies"] },
  play: async ({ canvas }) => {
    await expectPageTitle(canvas, /professional paperwork/i);
  },
};

export const Features: Story = {
  args: { className: "features-page", content: pages.features },
  play: async ({ canvas }) => {
    await expectPageTitle(canvas, /every feature/i);
  },
};

export const Templates: Story = {
  args: { className: "templates-page", content: pages.templates },
  play: async ({ canvas }) => {
    await expectPageTitle(canvas, /ready to start/i);
  },
};
