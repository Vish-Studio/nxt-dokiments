import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, waitFor } from "storybook/test";

import { LogoDropZone } from "../logo-drop-zone";

const meta = {
  title: "Dashboard/LogoDropZone",
  component: LogoDropZone,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[560px] max-w-full bg-base-100 p-6">
        <Story />
      </div>
    ),
  ],
  args: { onChoose: fn(), onFile: fn() },
} satisfies Meta<typeof LogoDropZone>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Upload logo" }));
    await expect(args.onChoose).toHaveBeenCalledOnce();
    await expect(
      canvas.getByText(
        "PNG, JPEG or WebP. Up to 1 MB and 2,000 px on the longest side.",
      ),
    ).toBeVisible();
  },
};

/** A file dragged over the zone darkens its border; dropping it hands it over. */
export const DragOver: Story = {
  play: async ({ args, canvasElement }) => {
    const zone = canvasElement.querySelector<HTMLElement>(".logo-drop-zone")!;
    const file = new File(["x"], "logo.png", { type: "image/png" });
    // Native events: Testing Library's fireEvent copies a DataTransfer's own
    // properties only, which drops its files. One per event, because a
    // dispatched drag event locks its DataTransfer.
    const drag = (type: "dragover" | "drop") => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(file);
      zone.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }),
      );
    };

    drag("dragover");
    await waitFor(() => expect(zone).toHaveClass("border-nox-noir"));

    drag("drop");
    await waitFor(() => expect(args.onFile).toHaveBeenCalledOnce());
    await expect(zone).not.toHaveClass("border-nox-noir");
  },
};

export const Uploading: Story = {
  args: { fileName: "kestrel-studio.png", isUploading: true, progress: 60 },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("button", { name: "Uploading… 60%" }),
    ).toHaveAttribute("aria-disabled", "true");
    await expect(
      canvas.getByRole("progressbar", { name: "Uploading logo" }),
    ).toHaveAttribute("value", "60");
  },
};

/** On a phone the drop lines are hidden and the button is full width. */
export const OnPhone: Story = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { layout: "fullscreen" },
};
