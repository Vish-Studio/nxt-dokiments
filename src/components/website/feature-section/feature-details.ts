import type { Icon } from "@phosphor-icons/react";
import {
  AddressBook,
  DeviceMobile,
  FilePdf,
  FilePlus,
  FolderSimpleStar,
  GraduationCap,
  House,
  ShareNetwork,
  Storefront,
} from "@phosphor-icons/react/dist/ssr";

/** What the Features page says about one feature (see `websiteFeatures` for the list). */
export interface FeatureDetails {
  /** Background token for the icon tile, e.g. `bg-play-teal`. */
  accent: string;
  bullets: string[];
  cta: { href: string; label: string };
  description: string;
  icon: Icon;
  title: string;
}

/**
 * Copy for every feature, keyed by the id in `websiteFeatures`. Kept to what
 * the app really does; the claims match the homepage and `docs/`.
 */
export const featureDetails: Record<string, FeatureDetails> = {
  clients: {
    accent: "bg-play-blue",
    bullets: [
      "Save name, phone, email, address and BRN once in My Clients.",
      "Pick a client while creating a document and the recipient section fills itself.",
      "See every client's documents together on their company page.",
    ],
    cta: { href: "/sign-up", label: "Add your clients" },
    description:
      "Stop retyping the same details. Your client book prefills every new document in one click.",
    icon: AddressBook,
    title: "Prefill your clients in one click.",
  },
  cvs: {
    accent: "bg-play-amber",
    bullets: [
      "Guided sections for experience, education, skills and languages.",
      "Write it once and preview it in every CV style.",
      "Classic is free; Modern and Minimalist come with a paid plan.",
      "Export a clean PDF, ready to attach.",
    ],
    cta: { href: "/for-students", label: "See Dokiments for students" },
    description:
      "A CV lives in its own tab, apart from client work, so it is easy to find and keep sharp.",
    icon: GraduationCap,
    title: "Write a CV that looks the part.",
  },
  dashboard: {
    accent: "bg-golden-harvest",
    bullets: [
      "A welcome card that points to your next step.",
      "A snapshot of your workspace and plan.",
      "Your latest document, one click away.",
    ],
    cta: { href: "/sign-up", label: "Create your free account" },
    description:
      "Saved templates, recent documents and your plan status live on one home screen, so you always know where to pick up.",
    icon: House,
    title: "Start from a calm dashboard.",
  },
  documents: {
    accent: "bg-play-purple",
    bullets: [
      "Guided fields with the finished document taking shape beside them.",
      "Documents grouped by the company they are for.",
      "Type, amount and status visible at a glance.",
    ],
    cta: { href: "/sign-up", label: "Create a document" },
    description:
      "Fill in guided fields and watch the document take shape. Everything you create stays with your account.",
    icon: FilePlus,
    title: "Keep every document in order.",
  },
  marketplace: {
    accent: "bg-play-teal",
    bullets: [
      "Invoices, contracts, quotations, proposals and more.",
      "Several visual styles for each document type.",
      "Preview any template before you commit to it.",
    ],
    cta: { href: "/marketplace", label: "Browse the marketplace" },
    description:
      "A growing collection of business-ready templates, so you never start from a blank page.",
    icon: Storefront,
    title: "Find the right template fast.",
  },
  mobile: {
    accent: "bg-play-purple",
    bullets: [
      "Add Dokiments to your home screen on mobile, tablet or desktop.",
      "The same workspace on every device.",
      "Notifications keep you up to date.",
    ],
    cta: { href: "/sign-up", label: "Get started" },
    description:
      "Dokiments installs like an app, so your documents are with you wherever you work.",
    icon: DeviceMobile,
    title: "Take it with you.",
  },
  "my-templates": {
    accent: "bg-play-pink",
    bullets: [
      "Save the templates you trust into your own library.",
      "Start repeat work from the right source every time.",
      "Your plan decides how many you can save.",
    ],
    cta: { href: "/sign-up", label: "Build your library" },
    description:
      "Your saved templates sit one click from a new document, so repeat work stays consistent.",
    icon: FolderSimpleStar,
    title: "Keep the ones you reuse.",
  },
  "pdf-export": {
    accent: "bg-play-pink",
    bullets: [
      "Download any finished document as a PDF.",
      "A polished layout, ready to send to your client.",
    ],
    cta: { href: "/sign-up", label: "Create your first PDF" },
    description:
      "Finish a document and download it as a PDF, ready to send. No extra tools needed.",
    icon: FilePdf,
    title: "A polished PDF, ready to send.",
  },
  sharing: {
    accent: "bg-play-blue",
    bullets: [
      "Share a document by email from the share dialog.",
      "Your client opens it from the link and signs it.",
      "Follow its status: awaiting signature, then signed.",
      "Download the signed PDF with both signatures.",
    ],
    cta: { href: "/sign-up", label: "Create a free account" },
    description:
      "Send a document and get it signed without chasing anyone. Recipients sign in to sign.",
    icon: ShareNetwork,
    title: "Send it. Get it signed.",
  },
};
