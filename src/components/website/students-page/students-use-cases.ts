import {
  Briefcase,
  Coins,
  GraduationCap,
  Receipt,
} from "@phosphor-icons/react/dist/ssr";

import type { UseCaseItem } from "@/components/website/use-cases/use-cases";
import { studentCvValues } from "@/lib/website/student-cv";

/** One card per situation on For students; the CV cards show the same student's CV. */
export const studentsUseCases: UseCaseItem[] = [
  {
    accent: "bg-play-pink",
    description:
      "Lead with your studies, projects and part-time jobs in a CV that looks as good as your grades.",
    href: "/sign-up",
    icon: GraduationCap,
    linkLabel: "Write your CV",
    tag: "CV",
    templateId: "classic-cv",
    title: "Internships & graduate roles",
    values: studentCvValues,
  },
  {
    accent: "bg-play-purple",
    description:
      "Write your CV once, preview it in every style and export a clean PDF, ready to attach to an application.",
    href: "/sign-up",
    icon: Briefcase,
    linkLabel: "Create your account",
    tag: "CV + PDF",
    templateId: "modern-cv",
    title: "University applications",
    values: studentCvValues,
  },
  {
    accent: "bg-play-teal",
    description:
      "Agree the work in writing with a clear quotation before you start a freelance or side project.",
    icon: Receipt,
    tag: "Quotations",
    templateId: "classic-quotation",
    title: "Freelance & side projects",
  },
  {
    accent: "bg-golden-harvest",
    description:
      "Send your first invoice from a ready-made template, with your client's details already filled in.",
    icon: Coins,
    tag: "Invoices",
    templateId: "classic-invoice",
    title: "Your first invoice",
  },
];
