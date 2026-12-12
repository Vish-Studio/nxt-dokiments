import { GraduationCap } from "@phosphor-icons/react/dist/ssr";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect } from "storybook/test";

import { ShowcaseDocument } from "@/components/website/showcase-document/showcase-document";

import { AudiencePanel } from "../audience-panel";

const meta = {
  title: "Website/AudiencePanel",
  component: AudiencePanel,
  tags: ["ai-generated"],
  parameters: { layout: "padded" },
  args: {
    accent: "bg-play-pink",
    description: "Build a CV that looks the part.",
    href: "/for-students",
    icon: GraduationCap,
    label: "For students",
    linkLabel: "See how it helps students",
    points: ["A CV built for a first job", "Free to start"],
    title: "Your first CV, made simple.",
    visual: (
      <ShowcaseDocument
        className="absolute left-1/2 top-[12%] w-3/5 -translate-x-1/2 -rotate-3"
        templateId="classic-quotation"
      />
    ),
  },
} satisfies Meta<typeof AudiencePanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: /first cv, made simple/i }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: /how it helps students/i }),
    ).toHaveAttribute("href", "/for-students");
  },
};
