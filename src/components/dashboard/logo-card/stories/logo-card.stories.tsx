import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import type { LogoCardAlert } from "@/lib/branding/logo-card-state";
import { brandingFixture } from "@/lib/storybook/logo-fixtures";

import { LogoCard, type LogoCardProps } from "../logo-card";

const empty = { updatedAt: 0 };

const meta = {
  title: "Dashboard/LogoCard",
  component: LogoCard,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[720px] max-w-full bg-base-200 p-6">
        <Story />
      </div>
    ),
  ],
  args: {
    alert: null,
    branding: empty,
    onRefuse: fn(),
    onRemove: fn(async () => {}),
    onRetry: fn(),
    onUpload: fn(),
    view: "empty",
  },
} satisfies Meta<typeof LogoCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  args: { branding: undefined, view: "loading" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("status", { name: "Loading your logo…" }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText(/Only documents you create from now on/),
    ).toBeVisible();
  },
};

export const Empty: Story = {
  play: async ({ canvasElement, canvas }) => {
    const input = canvasElement.querySelector<HTMLInputElement>(
      "[data-testid=logo-file-input]",
    )!;
    const click = fn();
    input.addEventListener("click", (event) => {
      event.preventDefault();
      click();
    });

    await userEvent.click(canvas.getByRole("button", { name: "Upload logo" }));
    await expect(click).toHaveBeenCalledOnce();
  },
};

/** An SVG is refused in the browser: the alert shows and nothing is sent. */
export const PickAnSvg: Story = {
  render: function Render(args: LogoCardProps) {
    const [alert, setAlert] = useState<LogoCardAlert | null>(null);

    return (
      <LogoCard
        {...args}
        alert={alert}
        onPick={() => setAlert(null)}
        onRefuse={(refusal) => {
          args.onRefuse(refusal);
          setAlert({ kind: "refusal", refusal });
        }}
      />
    );
  },
  play: async ({ args, canvasElement, canvas }) => {
    const input = canvasElement.querySelector<HTMLInputElement>(
      "[data-testid=logo-file-input]",
    )!;

    await userEvent.upload(
      input,
      new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], "logo.svg", {
        type: "image/svg+xml",
      }),
      { applyAccept: false },
    );

    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "This file is an SVG, which can't be used.",
    );
    await expect(args.onUpload).not.toHaveBeenCalled();
  },
};

export const Uploading: Story = {
  args: {
    progress: 60,
    uploadingFileName: "kestrel-studio.png",
    view: "uploading",
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Uploading… 60%" }),
    ).toHaveAttribute("aria-disabled", "true");
  },
};

export const RefusedSvg: Story = {
  args: { alert: { kind: "refusal", refusal: { reason: "svg" } } },
};

export const RefusedGif: Story = {
  args: {
    alert: { kind: "refusal", refusal: { label: "GIF", reason: "type" } },
  },
};

export const RefusedTooLarge: Story = {
  args: {
    alert: {
      kind: "refusal",
      refusal: { reason: "tooLarge", size: 2_516_582 },
    },
  },
};

export const RefusedTooManyPixels: Story = {
  args: {
    alert: {
      kind: "refusal",
      refusal: { height: 1200, reason: "tooManyPixels", width: 3200 },
    },
  },
};

export const RefusedUnreadable: Story = {
  args: { alert: { kind: "refusal", refusal: { reason: "unreadable" } } },
};

/** A failed upload offers Try again, which re-sends the same file. */
export const UploadFailed: Story = {
  args: { alert: { kind: "uploadFailed" } },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(args.onRetry).toHaveBeenCalledOnce();
  },
};

export const HasLogo: Story = {
  args: { branding: brandingFixture("wide"), view: "hasLogo" },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("img", { name: "Your logo" }),
    ).toHaveLength(2);
    await expect(
      canvas.getByText("770 × 300 px · 20 KB · added 29/11/26"),
    ).toBeVisible();
  },
};

export const HasSquareLogo: Story = {
  args: { branding: brandingFixture("square"), view: "hasLogo" },
};

export const HasTallLogo: Story = {
  args: { branding: brandingFixture("tall"), view: "hasLogo" },
};

export const Replacing: Story = {
  args: {
    branding: brandingFixture("wide"),
    progress: 60,
    uploadingFileName: "kestrel-studio-2026.png",
    view: "replacing",
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Uploading… 60%" }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(
      canvas.getByRole("button", { name: "Remove" }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(
      canvas.getByRole("progressbar", { name: "Uploading new logo" }),
    ).toBeVisible();
  },
};

/** Remove asks first; Cancel changes nothing. */
export const RemoveConfirm: Story = {
  args: { branding: brandingFixture("wide"), view: "hasLogo" },
  play: async ({ args, canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }));
    const body = within(canvasElement.ownerDocument.body);
    const dialog = await body.findByRole("dialog", {
      name: "Remove your logo?",
    });

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );
    await waitFor(() =>
      expect(
        body.queryByRole("dialog", { name: "Remove your logo?" }),
      ).toBeNull(),
    );
    await expect(args.onRemove).not.toHaveBeenCalled();
  },
};

export const Removing: Story = {
  args: {
    branding: brandingFixture("wide"),
    isRemoving: true,
    onRemove: fn(() => new Promise(() => {})),
    view: "hasLogo",
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Remove" }));
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      "dialog",
      { name: "Remove your logo?" },
    );

    await expect(
      within(dialog).getByRole("button", { name: /Removing/ }),
    ).toBeDisabled();
  },
};

export const RemoveFailed: Story = {
  args: {
    alert: { kind: "removeFailed" },
    branding: brandingFixture("wide"),
    view: "hasLogo",
  },
};

export const EmptyOnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};

export const HasLogoOnPhone: Story = {
  args: { branding: brandingFixture("wide"), view: "hasLogo" },
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
