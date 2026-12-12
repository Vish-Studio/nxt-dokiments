import {
  Briefcase,
  Coins,
  FileText,
  Receipt,
} from "@phosphor-icons/react/dist/ssr";

import type { UseCaseItem } from "@/components/website/use-cases/use-cases";

/** One card per department on For companies, each with the document it sends most. */
export const companiesUseCases: UseCaseItem[] = [
  {
    accent: "bg-play-teal",
    description:
      "Turn quotations and proposals around faster, with the client's details already filled in.",
    icon: Receipt,
    tag: "Quotes + proposals",
    templateId: "classic-quotation",
    title: "Sales",
  },
  {
    accent: "bg-play-pink",
    description:
      "Keep NDAs and contracts consistent by starting every one from the same saved template.",
    icon: Briefcase,
    tag: "NDAs + contracts",
    templateId: "classic-nda",
    title: "Legal",
  },
  {
    accent: "bg-play-blue",
    description:
      "Send clear invoices with the right client, amount and layout, and keep each one with its company.",
    icon: Coins,
    tag: "Invoices",
    templateId: "classic-invoice",
    title: "Finance",
  },
  {
    accent: "bg-golden-harvest",
    description:
      "Create purchase orders from guided fields so repeat admin work stays predictable.",
    icon: FileText,
    tag: "Purchase orders",
    templateId: "classic-purchase-order",
    title: "Operations",
  },
];
