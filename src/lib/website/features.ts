import { documentSharingEnabled } from "@/lib/sharing/feature-flag";

/** One feature of the app: the short facts shared by the nav and the Features page. */
export interface WebsiteFeature {
  /** Anchor on `/features` (`/features#clients`), also the key of its details. */
  id: string;
  /** Short name used in the Features dropdown. */
  label: string;
  /** One short line under the label in the Features dropdown. */
  summary: string;
}

const allFeatures: Array<WebsiteFeature & { requiresSharing?: boolean }> = [
  {
    id: "dashboard",
    label: "Dashboard",
    summary: "Templates, documents and plan on one home screen.",
  },
  {
    id: "marketplace",
    label: "Template marketplace",
    summary: "Browse invoices, contracts and more in several styles.",
  },
  {
    id: "my-templates",
    label: "My templates",
    summary: "Save the templates you reuse into your own library.",
  },
  {
    id: "documents",
    label: "Document editor",
    summary: "Fill guided fields and watch the document take shape.",
  },
  {
    id: "clients",
    label: "Client book",
    summary: "Save client details once and prefill every document.",
  },
  {
    id: "pdf-export",
    label: "PDF export",
    summary: "Download a polished PDF, ready to send.",
  },
  {
    id: "cvs",
    label: "CV builder",
    summary: "Build a CV from guided sections, in your choice of style.",
  },
  {
    id: "sharing",
    label: "Share and e-sign",
    summary: "Email a document and follow it until it is signed.",
    requiresSharing: true,
  },
  {
    id: "mobile",
    label: "Mobile app",
    summary: "Install it on your phone and stay notified.",
  },
];

/**
 * Every feature, in the order the Features page shows them and the header's
 * Features dropdown lists them. Sharing is left out while it is switched off
 * (`documentSharingEnabled`), so the site never promotes it early.
 */
export const websiteFeatures: WebsiteFeature[] = allFeatures
  .filter((feature) => !feature.requiresSharing || documentSharingEnabled)
  .map(({ id, label, summary }) => ({ id, label, summary }));
