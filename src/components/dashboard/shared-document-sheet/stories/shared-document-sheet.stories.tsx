import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { SharedDocument } from "@/types/sharing";
import { logoFixtures } from "@/lib/storybook/logo-fixtures";

import { SharedDocumentSheet } from "../shared-document-sheet";

const baseDocument: SharedDocument = {
  createdAt: new Date("2026-10-20T09:30:00Z").getTime(),
  id: "owner-1_doc-1",
  locked: false,
  name: "Website redesign NDA",
  ownerEmail: "alex@example.com",
  ownerId: "owner-1",
  ownerName: "Alex Morgan",
  recipients: [{ email: "sam@example.com", invitedAt: 1, status: "pending" }],
  signatures: {},
  sourceDocumentId: "doc-1",
  templateId: "nda",
  templateSnapshot: {
    description: "",
    documentType: "nda",
    fields: [
      { key: "title", label: "Title", type: "text" },
      { key: "terms", label: "Terms", type: "textarea" },
      {
        key: "recipientSignature",
        label: "Recipient signature",
        type: "text",
      },
    ],
    name: "NDA",
    style: {
      description: "",
      id: "classic",
      name: "Classic",
      tier: "free",
    },
  },
  updatedAt: 1,
  values: {
    terms: "Both parties agree to keep the project details confidential.",
    title: "Website redesign NDA",
  },
};

const signedDocument: SharedDocument = {
  ...baseDocument,
  locked: true,
  recipients: [
    {
      email: "sam@example.com",
      invitedAt: 1,
      signedAt: 2,
      status: "signed",
    },
  ],
  signatures: {
    "recipient-1": {
      email: "sam@example.com",
      signedAt: new Date("2026-10-21T14:05:00Z").getTime(),
      type: "typed",
      value: "Sam Rivera",
    },
  },
};

const senderSignedDocument: SharedDocument = {
  ...baseDocument,
  signatures: {
    "owner-1": {
      email: "alex@example.com",
      signedAt: new Date("2026-10-20T09:30:00Z").getTime(),
      type: "typed",
      value: "Alex Morgan",
    },
  },
  templateSnapshot: baseDocument.templateSnapshot && {
    ...baseDocument.templateSnapshot,
    fields: [
      ...baseDocument.templateSnapshot.fields,
      { key: "senderSignature", label: "Sender signature", type: "text" },
    ],
  },
  values: { ...baseDocument.values, senderSignature: "An editable draft" },
};

/** A layout with no recipient signature, so it was shared view-only. */
const viewOnlyDocument: SharedDocument = {
  ...baseDocument,
  templateSnapshot: baseDocument.templateSnapshot && {
    ...baseDocument.templateSnapshot,
    fields: baseDocument.templateSnapshot.fields.filter(
      (field) => field.key !== "recipientSignature",
    ),
  },
};

const meta = {
  title: "Dashboard/Shared Document Sheet",
  component: SharedDocumentSheet,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true } },
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-app-panel p-6">
        <Story />
      </div>
    ),
  ],
  args: {
    document: baseDocument,
    onSign: fn(),
    viewer: "recipient",
  },
} satisfies Meta<typeof SharedDocumentSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Signing stays disabled until a name is typed, then asks for confirmation. */
export const RecipientSigns: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const signButton = canvas.getByRole("button", { name: "Sign document" });
    await expect(signButton).toBeDisabled();

    await userEvent.type(
      canvas.getByLabelText("Type your full name to sign"),
      "  Sam Rivera  ",
    );
    await userEvent.click(signButton);
    const confirm = canvas.getByRole("dialog", { name: "Sign this document?" });
    await expect(confirm).toBeVisible();
    await expect(confirm).toHaveAttribute("data-layout", "centered");
    await expect(confirm).toHaveAccessibleDescription(
      "Signing locks this document for everyone. This can't be undone.",
    );

    await userEvent.click(
      within(confirm).getByRole("button", { name: "Sign and lock" }),
    );
    await expect(args.onSign).toHaveBeenCalledWith("Sam Rivera");
  },
};

/** The last attempt failed, so the reason shows beside the sign button. */
export const SignFailed: Story = {
  args: {
    errorMessage: "This document is locked and can no longer be signed.",
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent(
      "locked",
    );
  },
};

/** Signed: locked banner and the signature, with no way to sign again. */
export const Signed: Story = {
  args: { document: signedDocument },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/signed and locked/i)).toBeVisible();
    await expect(canvas.getByText("Sam Rivera")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Sign document" }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: "Download signed PDF" }),
    ).toBeVisible();
  },
};

/** Nothing to download until the recipient has signed. */
export const UnsignedHasNoPdf: Story = {
  args: { viewer: "owner" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", {
        name: "Download signed PDF",
      }),
    ).not.toBeInTheDocument();
  },
};

/** The owner sees the shared copy read-only, with no signing controls. */
export const OwnerPending: Story = {
  args: { viewer: "owner" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/sam@example.com/)).toBeVisible();
    await expect(
      canvas.queryByLabelText("Type your full name to sign"),
    ).not.toBeInTheDocument();
  },
};

/** The owner can download the signed copy too. */
export const OwnerSigned: Story = {
  args: { document: signedDocument, viewer: "owner" },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Download signed PDF",
      }),
    ).toBeVisible();
    const activity = within(
      within(canvasElement).getByRole("region", { name: "Activity" }),
    );
    await expect(
      activity.getByText(/Shared with sam@example.com/),
    ).toBeVisible();
    await expect(activity.getByText(/Signed by sam@example.com/)).toBeVisible();
  },
};

/** View-only: the recipient is told there is nothing to sign, and gets no signing controls. */
export const RecipientViewOnly: Story = {
  args: { document: viewOnlyDocument },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/shared with you to view/i)).toBeVisible();
    await expect(canvas.getByText("Not opened")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Sign document" }),
    ).not.toBeInTheDocument();
  },
};

/** The sender's signature comes from the record, and does not mark the copy signed. */
export const SenderSignedRecipientPending: Story = {
  args: { document: senderSignedDocument },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Alex Morgan")).toBeVisible();
    await expect(canvas.queryByText("An editable draft")).toBeNull();
    await expect(canvas.queryByText(/signed and locked/i)).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Sign document" }),
    ).toBeDisabled();
  },
};

/** Once the recipient signs, both signatures show. */
export const BothSigned: Story = {
  args: {
    document: {
      ...senderSignedDocument,
      locked: true,
      signatures: {
        ...senderSignedDocument.signatures,
        ...signedDocument.signatures,
      },
    },
    viewer: "owner",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Alex Morgan")).toBeVisible();
    await expect(canvas.getByText("Sam Rivera")).toBeVisible();
  },
};

/** The sender's logo travels with the shared copy, so the recipient sees it. */
export const WithSendersLogo: Story = {
  args: {
    document: {
      ...baseDocument,
      branding: {
        logo: {
          contentType: "image/png",
          height: logoFixtures.wide.height,
          path: "branding/owner1/AbCdEfGhIjKlMnOpQrSt_-.png",
          url: logoFixtures.wide.url,
          width: logoFixtures.wide.width,
        },
      },
      values: { ...baseDocument.values, fromName: "Kestrel Studio" },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "Kestrel Studio logo" }),
    ).toBeVisible();
  },
};
