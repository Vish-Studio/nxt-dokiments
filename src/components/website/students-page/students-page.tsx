import {
  DeviceMobile,
  FilePdf,
  FilePlus,
  GraduationCap,
  Receipt,
  Tag,
} from "@phosphor-icons/react/dist/ssr";

import { AudienceBenefits } from "@/components/website/audience-benefits/audience-benefits";
import { ConversionCta } from "@/components/website/conversion-cta/conversion-cta";
import { CvShowcase } from "@/components/website/cv-showcase/cv-showcase";
import { DeviceBrowser } from "@/components/website/device-browser/device-browser";
import { PageHero } from "@/components/website/page-hero/page-hero";
import { studentsUseCases } from "@/components/website/students-page/students-use-cases";
import { UseCases } from "@/components/website/use-cases/use-cases";
import { WebsitePage } from "@/components/website/website-page/website-page";
import { appScreens } from "@/lib/website/app-screens";

const benefits = [
  {
    accent: "bg-play-pink",
    description:
      "Lead with your studies, projects, part-time jobs and volunteering. Guided sections mean you never face a blank page.",
    icon: GraduationCap,
    title: "A CV built for a first job",
  },
  {
    accent: "bg-golden-harvest",
    description:
      "Create an account for free and use the Classic CV style at no cost. Upgrade only if you want more styles.",
    icon: Tag,
    title: "Free to start",
  },
  {
    accent: "bg-play-teal",
    description:
      "Download a clean PDF for internships, graduate roles and university applications, ready to attach.",
    icon: FilePdf,
    title: "Export as a PDF",
  },
  {
    accent: "bg-play-blue",
    description:
      "Picking up freelance work or a side project? Send a clear quotation or invoice from a ready-made template.",
    icon: Receipt,
    title: "Ready for your first client",
  },
  {
    accent: "bg-play-purple",
    description:
      "Add Dokiments to your home screen and update your CV between lectures, on any device.",
    icon: DeviceMobile,
    title: "Works on your phone",
  },
  {
    accent: "bg-play-amber",
    description:
      "Your CV and documents stay in your account, so you can edit and reuse them for every application.",
    icon: FilePlus,
    title: "Everything in one place",
  },
];

/** What Dokiments does for students: CVs first, then their first paid work. */
export const StudentsPage = () => (
  <WebsitePage className="students-page">
    <PageHero
      description="Build a CV that looks the part, and send your first quotation or invoice, without paying for design tools or starting from a blank page."
      eyebrow="For students"
      highlight="first CV"
      primaryAction={{ href: "/sign-up", label: "Create a free account" }}
      secondaryAction={{ href: "/features#cvs", label: "See the CV builder" }}
      title="Your first CV, and your first client, made simple."
      visual={
        <DeviceBrowser
          alt={appScreens.cv.alt}
          height={appScreens.cv.height}
          priority
          sizes="(min-width: 1024px) 50vw, 90vw"
          src={appScreens.cv.src}
          url="dokiments.com/my-documents"
          width={appScreens.cv.width}
        />
      }
    />

    <AudienceBenefits
      benefits={benefits}
      description="Everything you need to apply for roles and start earning, in one account."
      eyebrow="What you get"
      highlight="students."
      title="Made for students."
    />
    <CvShowcase />
    <UseCases
      description="From your first application to your first paid project, Dokiments has the document ready."
      eyebrow="Where it helps"
      highlight="first step."
      items={studentsUseCases}
      title="Ready for every first step."
    />
    <ConversionCta
      description="Create a free account and start your CV today."
      placement="students_page"
      title="Start your CV today."
    />
  </WebsitePage>
);
