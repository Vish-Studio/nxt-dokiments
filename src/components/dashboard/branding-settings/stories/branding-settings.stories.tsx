import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClientProvider } from "@tanstack/react-query";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { makeStoryQueryClient } from "@/lib/query/story-query-client";
import { brandingFixture, logoFixtures } from "@/lib/storybook/logo-fixtures";
import type { AccountBranding } from "@/types/branding";

import { BrandingSettings } from "../branding-settings";

type UploadReply =
  AccountBranding | "network" | { body: unknown; status: number };

type Api = {
  /** What `GET /api/branding` answers; `"fail"` is a `500`. */
  branding: AccountBranding | "fail";
  /** `"fail"` makes the remove answer `500`. */
  remove?: "fail" | "ok";
  /** What each upload answers, in turn; the last one repeats. */
  uploads: UploadReply[];
};

const empty: AccountBranding = { updatedAt: 0 };

/** The file name of every upload a story sent, in order. */
let sentFiles: string[] = [];

/**
 * Stubs the branding API for one story: `fetch` for the read and the remove,
 * `XMLHttpRequest` for the upload (it reports progress, which fetch can't).
 * Returns the cleanup, so other stories never see the fakes.
 */
const stubApi = (api: Api) => () => {
  const realFetch = window.fetch;
  const RealXhr = window.XMLHttpRequest;
  let current = api.branding;
  let uploadIndex = 0;
  sentFiles = [];

  window.fetch = (async (url: string, init?: RequestInit) => {
    if (
      String(url).includes("/api/branding/logo") &&
      init?.method === "DELETE"
    ) {
      if (api.remove === "fail") {
        return Response.json({ error: "Failed." }, { status: 500 });
      }
      current = empty;
      return Response.json({ branding: empty });
    }
    if (String(url).includes("/api/branding")) {
      return current === "fail"
        ? Response.json({ error: "Failed." }, { status: 500 })
        : Response.json({ branding: current });
    }
    return Response.json({ error: "Unhandled in story mock" }, { status: 500 });
  }) as typeof window.fetch;

  class FakeXhr {
    onabort: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onload: (() => void) | null = null;
    responseText = "";
    status = 0;
    upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
      onprogress: null,
    };
    open() {}
    setRequestHeader() {}
    send(body: FormData) {
      sentFiles.push((body.get("file") as File).name);
      const reply =
        api.uploads[Math.min(uploadIndex++, api.uploads.length - 1)];

      setTimeout(() => {
        this.upload.onprogress?.({
          lengthComputable: true,
          loaded: 60,
          total: 100,
        } as ProgressEvent);
      }, 10);
      setTimeout(() => {
        if (reply === "network") {
          this.onerror?.();
          return;
        }
        if ("status" in reply) {
          this.status = reply.status;
          this.responseText = JSON.stringify(reply.body);
        } else {
          current = reply;
          this.status = 200;
          this.responseText = JSON.stringify({ branding: reply });
        }
        this.onload?.();
      }, 60);
    }
  }
  window.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;

  return () => {
    window.fetch = realFetch;
    window.XMLHttpRequest = RealXhr;
  };
};

/**
 * A real PNG, so it passes the browser's checks. Decoded by hand, because
 * `fetch` is stubbed in these stories.
 */
const pngFile = () =>
  new File(
    [
      Uint8Array.from(atob(logoFixtures.wide.url.split(",")[1]), (character) =>
        character.charCodeAt(0),
      ),
    ],
    "kestrel-studio.png",
    { type: "image/png" },
  );

const pick = async (canvasElement: HTMLElement) =>
  userEvent.upload(
    canvasElement.querySelector<HTMLInputElement>(
      "[data-testid=logo-file-input]",
    )!,
    pngFile(),
  );

const meta = {
  title: "Dashboard/BrandingSettings",
  component: BrandingSettings,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <QueryClientProvider client={makeStoryQueryClient()}>
        <div className="min-h-screen bg-base-200 p-6">
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
} satisfies Meta<typeof BrandingSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

export const UploadSucceeds: Story = {
  beforeEach: stubApi({ branding: empty, uploads: [brandingFixture("wide")] }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The keyboard path: focus is on Upload logo when the file is picked.
    (await canvas.findByRole("button", { name: "Upload logo" })).focus();

    await pick(canvasElement);

    await expect(
      await within(document.body).findByText(
        "Logo saved. New documents will show it.",
      ),
    ).toBeVisible();
    // Upload logo is gone, so focus moves to Replace logo, not the page.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        canvas.getByRole("button", { name: "Replace logo" }),
      ),
    );
  },
};

export const ReplaceSucceeds: Story = {
  beforeEach: stubApi({
    branding: brandingFixture("square"),
    uploads: [brandingFixture("wide")],
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("button", { name: "Replace logo" });

    await pick(canvasElement);

    await expect(
      await within(document.body).findByText(
        "Logo replaced. New documents will show the new one.",
      ),
    ).toBeVisible();
  },
};

export const RemoveSucceeds: Story = {
  beforeEach: stubApi({ branding: brandingFixture("wide"), uploads: [] }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      await canvas.findByRole("button", { name: "Remove" }),
    );
    await userEvent.click(
      within(
        await body.findByRole("dialog", { name: "Remove your logo?" }),
      ).getByRole("button", { name: "Remove logo" }),
    );

    await expect(await body.findByText("Logo removed.")).toBeVisible();
    // Remove is gone, so focus moves to Upload logo, not the page.
    await waitFor(() =>
      expect(document.activeElement).toBe(
        canvas.getByRole("button", { name: "Upload logo" }),
      ),
    );
  },
};

export const UploadFails: Story = {
  beforeEach: stubApi({ branding: empty, uploads: ["network"] }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("button", { name: "Upload logo" });

    await pick(canvasElement);

    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("Your logo couldn't be uploaded.");
    await expect(
      within(alert).getByRole("button", { name: "Try again" }),
    ).toBeVisible();
  },
};

/** Try again sends the same file again; this time it succeeds. */
export const RetrySendsTheSameFile: Story = {
  beforeEach: stubApi({
    branding: empty,
    uploads: ["network", brandingFixture("wide")],
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("button", { name: "Upload logo" });

    await pick(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Try again" }),
    );

    await expect(
      await within(document.body).findByText(
        "Logo saved. New documents will show it.",
      ),
    ).toBeVisible();
    await expect(sentFiles).toEqual([
      "kestrel-studio.png",
      "kestrel-studio.png",
    ]);
  },
};

/** The server's refusal shows its own words; there is no Try again. */
export const ServerRefusal: Story = {
  beforeEach: stubApi({
    branding: empty,
    uploads: [
      {
        body: {
          error: "We couldn't read this file as an image.",
          refusal: { reason: "unreadable" },
        },
        status: 422,
      },
    ],
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("button", { name: "Upload logo" });

    await pick(canvasElement);

    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent(
      "We couldn't read this file as an image.",
    );
    await expect(within(alert).queryByRole("button")).toBeNull();
  },
};

export const RateLimited: Story = {
  beforeEach: stubApi({
    branding: brandingFixture("wide"),
    uploads: [{ body: { error: "Too many." }, status: 429 }],
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole("button", { name: "Replace logo" });

    await pick(canvasElement);

    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "You've changed your logo many times in the last hour.",
    );
  },
};

/** A failed remove keeps the logo and offers Try again. */
export const RemoveFails: Story = {
  beforeEach: stubApi({
    branding: brandingFixture("wide"),
    remove: "fail",
    uploads: [],
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(document.body);

    await userEvent.click(
      await canvas.findByRole("button", { name: "Remove" }),
    );
    await userEvent.click(
      within(
        await body.findByRole("dialog", { name: "Remove your logo?" }),
      ).getByRole("button", { name: "Remove logo" }),
    );

    const alert = await canvas.findByRole("alert");
    await expect(alert).toHaveTextContent("Your logo couldn't be removed.");
    await expect(
      canvas.getByRole("button", { name: "Replace logo" }),
    ).toBeVisible();
  },
};

export const LoadFails: Story = {
  beforeEach: stubApi({ branding: "fail", uploads: [] }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await waitFor(() =>
      expect(canvas.getByRole("alert")).toHaveTextContent(
        "Your logo couldn't be loaded.",
      ),
    );
  },
};

export const OnPhone: Story = {
  beforeEach: stubApi({ branding: brandingFixture("wide"), uploads: [] }),
  globals: { viewport: { value: "mobile1", isRotated: false } },
};
