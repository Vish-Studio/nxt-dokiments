import {
  AddressBook,
  FilePdf,
  FolderSimpleStar,
  ShieldCheck,
  Stack,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";

import { AudienceBenefits } from "@/components/website/audience-benefits/audience-benefits";
import { ClientsShowcase } from "@/components/website/clients-showcase/clients-showcase";
import { ConversionCta } from "@/components/website/conversion-cta/conversion-cta";
import { DeviceBrowser } from "@/components/website/device-browser/device-browser";
import { PageHero } from "@/components/website/page-hero/page-hero";
import { SignShowcase } from "@/components/website/sign-showcase/sign-showcase";
import { TemplateStrip } from "@/components/website/template-strip/template-strip";
import { companiesUseCases } from "@/components/website/companies-page/companies-use-cases";
import { UseCases } from "@/components/website/use-cases/use-cases";
import { WebsitePage } from "@/components/website/website-page/website-page";
import { documentSharingEnabled } from "@/lib/sharing/feature-flag";
import { appScreens } from "@/lib/website/app-screens";

const benefits = [
  {
    accent: "bg-play-teal",
    description:
      "Quotations, invoices, contracts, NDAs and proposals share one look, because everyone starts from the same saved template.",
    icon: Stack,
    title: "Consistent documents",
  },
  {
    accent: "bg-play-blue",
    description:
      "Save each client's details once. Their name, address and BRN fill in whenever you create a document for them.",
    icon: AddressBook,
    title: "Faster paperwork",
  },
  {
    accent: "bg-play-pink",
    description:
      "Documents are grouped by the company they are for, with type, amount and status at a glance.",
    icon: UsersThree,
    title: "Every client in order",
  },
  {
    accent: "bg-golden-harvest",
    description:
      "Save the templates your business relies on and start repeat work from the right source every time.",
    icon: FolderSimpleStar,
    title: "Your own template library",
  },
  {
    accent: "bg-play-purple",
    description:
      "Finish a document and download it as a polished PDF, ready to send to your client.",
    icon: FilePdf,
    title: "Professional PDFs",
  },
  {
    accent: "bg-play-amber",
    description:
      "Your plan decides which template styles you can use and how many you can save, so access stays in step with your account.",
    icon: ShieldCheck,
    title: "Access follows the account",
  },
];

/** What Dokiments helps companies accomplish: faster, consistent client paperwork. */
export const CompaniesPage = () => (
  <WebsitePage className="companies-page">
    <PageHero
      description="Give clients polished documents every time. Dokiments turns saved templates and a reusable client book into paperwork that is fast to produce and consistent across your team."
      eyebrow="For companies"
      highlight="paperwork"
      primaryAction={{ href: "/sign-up", label: "Create a free account" }}
      secondaryAction={{ href: "/features", label: "See all features" }}
      title="Send professional paperwork in minutes, not hours."
      visual={
        <DeviceBrowser
          alt={appScreens.documents.alt}
          height={appScreens.documents.height}
          priority
          sizes="(min-width: 1024px) 50vw, 90vw"
          src={appScreens.documents.src}
          url="dokiments.com/my-documents"
          width={appScreens.documents.width}
        />
      }
    />

    <TemplateStrip />
    <AudienceBenefits
      benefits={benefits}
      description="Less time rebuilding the same document, more time on the work you are paid for."
      eyebrow="What you accomplish"
      highlight="clients see."
      title="Better paperwork is what clients see."
    />
    <ClientsShowcase />
    {documentSharingEnabled ? <SignShowcase /> : null}
    <UseCases
      description="Each team sends different documents. Dokiments gives every one of them a saved template and the same client details, so the paperwork looks like it came from one company."
      eyebrow="By department"
      highlight="sends paperwork."
      items={companiesUseCases}
      title="Built for every team that sends paperwork."
    />
    <ConversionCta
      description="Create a free account and send your first professional document today."
      placement="companies_page"
      title="Put your paperwork on autopilot."
    />
  </WebsitePage>
);
